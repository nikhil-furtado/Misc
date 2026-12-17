# design-tokens-build

## Use when
An app themes through the token contract (design-tokens-contract) and needs that theme as files: CSS variables per mode scope, a Tailwind v4 bridge, shadcn HSL triplets, opaque hex for email, PDF, OG images and the web manifest, a DTCG document, a Flutter `tokens.g.dart`, or a Tailwind v3 preset for a migration. The same module is the CI contrast gate: it reads the stylesheets in cascade order (tokens.css, then the app's overrides.css), resolves every custom property per scope and measures every pair of the manifest; a colour token that no pair names fails.
- If you need "build my theme and fail CI when a pair drops below its minimum", use `buildTokens` (or `buildTokenFiles` with `check`).
- If you need "gate the stylesheets the browser actually loads", use `gateCss` / `checkCssFiles` / `defineContrastSuite`.

## Not for
- Defining roles, scales or the pairs table, or base element styles: design-tokens-contract owns them (and its own stylesheet).
- Deriving a new palette from a brand colour: design-color-science (`solvePalette`); lay its result over a theme with `withSolvedRoles`.
- Proving rendered pages: the gate checks token pairs, not where a component puts them. Run axe per theme and mode in a real browser (kitchen-sink app).

## Install
`foundry add design-tokens-build`. No env variables, tables or routes; zero runtime packages (tailwindcss and postcss are test-only pins).

## Wire
```ts
import { readFileSync } from "node:fs";
import { buildTokens, readThemeSource } from "./foundry/design-tokens-build/src/index";
import { buildTokenFiles, defineContrastSuite } from "./foundry/design-tokens-build/src/server";

const { gate } = buildTokens(readThemeSource(readFileSync("theme.json", "utf8")));
if (!gate.ok) throw new Error(gate.problems.join("\n"));                    // the build gates its own output
const r = buildTokenFiles("theme.json", "src/styles/tokens", { check: process.env.CI === "true" });
if (r.drift.length > 0 || !r.gate.ok) throw new Error(`stale or failing tokens: ${[...r.drift, ...r.gate.problems].join("; ")}`);
defineContrastSuite({ css: ["src/styles/tokens/tokens.css", "src/styles/overrides.css"], manifest: "src/styles/tokens/tokens.manifest.json" }, { describe, it });
```
Sources (`src/model.ts`, `src/dtcg.ts`): `resolveSource(themeFile, { extensions?, extensionPairs? }): ResolvedTheme` (runs the contract's `themeProblems`; throws ThemeContractError or TokenBuildError); `readThemeSource(json)` (theme file or DTCG, object or text); `readDtcg(json, { id? })` and `toDtcg(theme)` (DTCG 2025.10 colour objects, modes in `$extensions.mode`, authored literals kept in `$extensions.foundry.css`); `checkResolved(theme)` validates a hand-built one (the id must be a lower-case slug of at most 64 characters); `TokenBuildError { code, path }` (codes alias-cycle, alias-depth, alias-missing, reserved-name, bad-name, bad-value, bad-document, bad-option); `RESERVED_NAMES`. Types `ResolvedTheme`, `ExtensionPair { fg, bg, min, purpose }`.

Emitters (pure text): `emitCss(theme, { scopes?, aliases? })` (type `Scopes`, selectors per mode; `themeScopes(theme, root?)` for several themes under `[data-theme]`); `emitTailwind4(theme)` (`@theme inline reference`); `emitShadcnHsl(theme, { scopes? })`; `emitTailwind3Preset(theme)`; `emitDart(theme, { className? })`; `emitHexModule(theme)`, `emitTokensJson(theme)`, `emitThemeColors(theme)` (opaque canvas per mode for `<meta name="theme-color">`); `tokenManifest(theme, { pairs?, exempt? }): TokenManifest` (type `Exemption { token, reason }`).

Build (`src/build.ts`): `TARGETS` (target to file names), `parseTargets("css,dart")` (type `Target`), `buildTokens(theme, BuildOptions): BuildResult` (`{ files, gate }`; default targets css, tailwind4, hex-module, manifest, report).

Gate (`src/gate.ts`): `gateCss(sources: CssSource[], manifest: GateManifest, opts?: ContrastGateOptions): ContrastGateResult` (`{ ok, problems, pairs, scopes }`); pairs are `[fg, bg, min | group, purpose]` with `PAIR_GROUPS` (text 4.5, large 3, ui 3, on-accent 4.5); `expand: { ink, surface }` plus reasoned `exceptions`; options `scopes`, `canvas`, `vizHueBan`, `minDeltaE`, `focusRing`, `conditions` (default true: each set of @media/@supports/@container conditions that changes a colour is measured as a variant named `light @media (...)` beside the base), `ignore: [{ selector?, condition?, reason }]`. `formatContrastReport(result, title?)` is contrast-report.md.

Bridges: `colorReader` is the contract's `ColorReader` (tuple) over design-color-science's `parseColor` (object), for `gateTheme(theme, { read: colorReader })`. `withSolvedRoles(theme, solved.roles, { renames? })` and `SOLVER_RENAMES` (solver `secondary` to `spot`, `secondary-ink` to `spot-ink`).

Server (`src/server.ts`, node:fs): `buildTokenFiles(input, outDir, { check?, ...BuildOptions })`, `checkCssFiles({ css, manifest, ...ContrastGateOptions })`, `defineContrastSuite(opts, { describe, it })`.

## Gotchas
- Every colour reaches every layer through the build. Components, email, embed scripts and the web manifest read tokens.css, tokens.hex.ts or `emitThemeColors`; a literal brand hex in a component is the bug this module exists to end. Print, email, PDF and OG code import the hex module so they cannot drift into another palette or typeface.
- PDF text needs embedded font files for what it prints (the rupee sign, Devanagari). The hex module names the families; it ships no font files.
- The gate proves pairs, not pages: run axe on rendered pages in both themes too (jsdom cannot measure contrast). A component can still put ink-3 on the wrong surface.
- An extension needs a pair (`extensionPairs`) or the gate fails it as uncovered. `tokenManifest` never exempts an extension by itself; add `exempt: [{ token, reason }]` where a colour is decorative.
- Never name an extension like a role, an alias (`secondary`, `primary`, `chart-1`) or a contract variable (`radius`, `font-ui`, `space-xs`, `z-modal`; `RESERVED_NAMES` is built from the contract's data): `--secondary` is the alias for surface-2 and an extension would overwrite it. Solver output goes through `withSolvedRoles`, which renames and gives `spot` a 3:1 mark pair on the canvas. It overlays only the solved roles: hover, press, surface-3 and the state tones keep the base theme's values, so read the build's gate.
- A scope is the element its selectors describe (`:root` plus `.dark` for `<html class="dark">`). Any selector that matches that element is measured: `html`, `:root.dark`, `:is(:root)`, `:where(.dark)`, `:ROOT`, an escaped class, nested `&.dark`. A colour set anywhere else (`body`, `*`, `.card`, `:root .x`, `:hover`) fails the gate with file:line, because no scope measures it: move it onto a scope selector, add a scope for it, or `ignore` it with a reason.
- Conditional rules are variants, not replacements: a passing `@media (prefers-contrast: more)` value never hides a failing base value. With `conditions: false` each conditional colour is reported instead. Combinations of independent conditions are not measured together.
- A colour the reader cannot measure (`color-mix()`, `lab()`, `light-dark()`, `tomato`) fails as a new token; use a plain colour or exempt it with a reason. Only Tailwind's own internal `--tw-*` colour variables are skipped.
- A manifest whose modes are empty or unknown, `scopes: {}` or a manifest with no pair fails: a gate that measures nothing proves nothing. The reader throws RangeError past 4 MB, 64 nested blocks or 1,000 selectors in one rule.
- A translucent background is painted over the scope's `canvas`, an approximation of the real backdrop; the contract's glass check covers the worst backdrop.
- The shadcn HSL file replaces the alias block (`emitCss(theme, { aliases: false })`), never sits beside it. `ring` is a contract role (a full colour), so `hsl(var(--ring))` does not work in HSL mode; use `var(--ring)`.
- The Tailwind v3 preset is for migration only and carries no keyframes or animations; the dark variant is `.dark` or `[data-mode="dark"]`.
- Ratios in messages and the report are floored (`4.4972` prints `4.49`); pass or fail is decided on the raw ratio.

## Verify
`foundry verify design-tokens-build --strict` exits 0. The Tailwind compile test runs when `FOUNDRY_TAILWIND_DIR` points at an install of the pinned tailwindcss; golden files are rewritten with `FOUNDRY_UPDATE_GOLDEN=1` (review the diff).
