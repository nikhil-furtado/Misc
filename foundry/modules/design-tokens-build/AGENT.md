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
`foundry add design-tokens-build`. No env variables, tables or routes; zero runtime packages (tailwindcss and postcss are test-only pins). `foundry tokens build [--theme id] [--target css|tailwind|dart|json] [--out dir]` runs this module's `bin/tokens.mjs` on plain Node 22.18+ in any directory; it writes nothing when the gate fails (exit 1), usage errors exit 2, an unreadable input 4. `--input theme.json` (an app's own theme file or DTCG document), `--check` (report drift, write nothing), `--json` and comma-separated targets (`--target css,dart`) work only through `node <module>/bin/tokens.mjs build ...` or the app script `npm run tokens:build -- ...`, not through `foundry tokens build`.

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

Gate (`src/gate.ts`): `gateCss(sources: CssSource[], manifest: GateManifest, opts?: ContrastGateOptions): ContrastGateResult` (`{ ok, problems, pairs, scopes }`); pairs are `[fg, bg, min | group, purpose]` with `PAIR_GROUPS` (text 4.5, large 3, ui 3, on-accent 4.5); `expand: { ink, surface }` plus reasoned `exceptions`; options `scopes` (mode to element states: each selector is one state, see Gotchas; default `DEFAULT_GATE_SCOPES`), `canvas`, `vizHueBan`, `minDeltaE`, `focusRing`, `conditions` (default true: every combination of the @media/@supports/@container conditions that set a colour is measured as a variant named `light @media (...) @supports (...)` beside the base, at most `MAX_VARIANTS` = 32), `exclusive: [[cond, cond], ...]` (conditions never true together, so never combined), `ignore: [{ selector?, condition?, reason }]` (`selector: "@import"` excuses imports). `formatContrastReport(result, title?)` is contrast-report.md.

Bridges: `colorReader` is the contract's `ColorReader` (tuple) over design-color-science's `parseColor` (object), for `gateTheme(theme, { read: colorReader })`. `withSolvedRoles(theme, solved.roles, { renames? })` and `SOLVER_RENAMES` (solver `secondary` to `spot`, `secondary-ink` to `spot-ink`).

Server (`src/server.ts`, node:fs): `buildTokenFiles(input, outDir, { check?, ...BuildOptions })`, `checkCssFiles({ css, manifest, ...ContrastGateOptions })`, `defineContrastSuite(opts, { describe, it })`.

## Gotchas
- Every colour reaches every layer through the build. Components, email, embed scripts and the web manifest read tokens.css, tokens.hex.ts or `emitThemeColors`; a literal brand hex in a component is the bug this module exists to end. Print, email, PDF and OG code import the hex module so they cannot drift into another palette or typeface.
- PDF text needs embedded font files for what it prints (the rupee sign, Devanagari). The hex module names the families; it ships no font files.
- The gate proves pairs, not pages: run axe on rendered pages in both themes too (jsdom cannot measure contrast). A component can still put ink-3 on the wrong surface.
- An extension needs a pair (`extensionPairs`) or the gate fails it as uncovered. `tokenManifest` never exempts an extension by itself; add `exempt: [{ token, reason }]` where a colour is decorative.
- Never name an extension like a role, an alias (`secondary`, `primary`, `chart-1`) or a contract variable (`radius`, `font-ui`, `space-xs`, `z-modal`; `RESERVED_NAMES` is built from the contract's data): `--secondary` is the alias for surface-2 and an extension would overwrite it. Solver output goes through `withSolvedRoles`, which renames and gives `spot` a 3:1 mark pair on the canvas. It overlays only the solved roles: hover, press, surface-3 and the state tones keep the base theme's values, so read the build's gate.
- A scope is a list of element states, each measured alone: light is `:root` (html with no class), `:root.theme-light`, `:root[data-mode="light"]`; dark is `:root.dark`, `:root[data-mode="dark"]`; each mode also has its islands (`.theme-light`, `[data-mode="light"]`, `.dark`, `[data-mode="dark"]`), measured inside every root state of every scope (`dark (.dark in :root.theme-light)`) and inheriting the values computed on that html, var() already resolved there. So `:root:not(.dark)` also reaches `html[data-mode="dark"]`; write `:root:not(.dark):not([data-mode="dark"])`, or style both forms. A stylesheet that honours only `.dark` fails the `[data-mode]` states: pass `scopes` that match your app. Problems name the first state `light`, the others `light (:root.theme-light)`. An island no rule matches is its parent, measured there.
- Any selector that matches a state is measured (`html`, `:is(:root)`, `:where(.dark)`, `:ROOT`, an escaped class, nested `&.dark`), selector by selector: in `.theme-light, body {...}` the `body` part still fails. A colour set anywhere else (`body`, `*`, `.card`, `:root .x`, `:hover`, `::before`) fails with file:line: move it onto a state, add a scope, or `ignore` it with a reason (an entry excuses only the selector or condition it names).
- A custom property a colour reads through var() is a colour too (`--ink-l` in `hsl(0 0% var(--ink-l))`): set it only where a state is measured. A knob or alias set only on `:root` (`--muted: var(--ink-3)`) is computed on html, so a forced island inherits html's colour, not its own: declare it on every scope's selectors, as tokens.css does.
- Colours inside at-rules the gate does not read fail with file:line: a `@theme` `--color-<token>` that shadows the bridge's mapping (Tailwind then paints that value) and a `@keyframes` frame that sets a gated token always; any other colour there unless `ignore` names `"@theme"` / `"@keyframes"` with a reason.
- Conditional rules are variants, never replacements, and they are combined: a breakpoint plus `@supports` is measured together. Past 32 combinations the gate fails: list conditions that cannot hold together in `exclusive` (`prefers-color-scheme: dark` and `: light`) or ignore them with a reason. With `conditions: false` each conditional colour is reported instead.
- Cascade layers rank as a tree: `theme.fix` sits inside `theme`, so it loses to a later top-level `app`, and a layer's own styles beat its sublayers. `@import` fails the gate (pass the imported file in `css`); `@property` with `inherits: false` on a colour fails, and an `initial-value` counts where no rule sets the token.
- A colour the reader cannot measure (`color-mix()`, `lab()`, `light-dark()`, `tomato`) fails as a new token; use a plain colour or exempt it with a reason. Only Tailwind's own internal `--tw-*` colour variables are skipped.
- A manifest whose modes are empty or unknown, `scopes: {}` or a manifest with no pair fails: a gate that measures nothing proves nothing. The reader throws RangeError past 4 MB, 64 nested blocks, 1,000 selectors in one rule or nested selectors that flatten to more than 4 times the file; var() expansion past its budget fails as unmeasurable.
- A translucent background is painted over the scope's `canvas`, an approximation of the real backdrop; the contract's glass check covers the worst backdrop.
- The shadcn HSL file replaces the alias block (`emitCss(theme, { aliases: false })`), never sits beside it. `ring` is a contract role (a full colour), so `hsl(var(--ring))` does not work in HSL mode; use `var(--ring)`.
- The Tailwind v3 preset is for migration only and carries no keyframes or animations; the dark variant is `.dark` or `[data-mode="dark"]`.
- Ratios in messages and the report are floored (`4.4972` prints `4.49`); pass or fail is decided on the raw ratio.

## Verify
`foundry verify design-tokens-build --strict` exits 0. The Tailwind compile test runs when `FOUNDRY_TAILWIND_DIR` points at an install of the pinned tailwindcss; golden files are rewritten with `FOUNDRY_UPDATE_GOLDEN=1` (review the diff).
