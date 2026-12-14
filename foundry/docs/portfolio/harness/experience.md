# harness (Taskmith): EXPERIENCE lens survey

Repo: `/home/user/harness` (package `harness-desktop` 0.3.0, product renamed **Taskmith**). Read-only survey. All values below were read from the files named; nothing is inferred beyond what is stated as such.

Evidence screenshots (rendered from a scratch copy of the real `#/styleguide` route, repo untouched):

- `shots/styleguide-dark.png` - hero, token swatches, live gauges, Night Grid (dark).
- `shots/styleguide-light.png` - same page in Blueprint Paper (light).
- `shots/sg-buttons-dark.png` - button variants and sizes.
- `shots/sg-status-dark.png` - LEDs, task status pills, priority ladders, confidence badges, badges and tags.
- `shots/sg-gauges-dark.png` - 20-segment capacity gauges including hatched estimated state.

## Design language

**Name:** "Night Grid Control Room" (`DESIGN.md`, `docs/ARCHITECTURE.md` section 4.3-4.8, `src/components/ui/README.md`). A control room that looks down on a living retro-isometric city (Pixi.js World). The light theme is "Blueprint Paper".

**Personality:** precise, calm, instrument-like. It is the opposite of a gamified dashboard.

**Audience** (`PRODUCT.md`): AI power users, founders and developers who juggle several AI subscriptions (Claude Code, Codex, Antigravity, Ollama, paid API); later small teams and agencies.

**Product frame:** "a local-first AI workload operating system". It plans and routes work across subscriptions. The visual job is to make capacity, confidence and "what needs me" legible at a glance.

**Brand rules, as written in the repo:**

- Flat colour on deep navy. 1px hairlines. No gradients, except the World sky.
- A faint 24px night grid (`.grid-bg`: `--grid-minor #ffffff05`, `--grid-major #7dd3fc0b`, `--grid-size 24px`).
- One action colour: sodium orange `#ff8a3d` (dark) / `#e2621b` (light). Everything else is data colour.
- **Chamfered housings:** every panel, modal and button is an octagon cut with `clip-path`. An even-odd `::after` ring makes the 1px hairline follow the cut. Classes `.chamfer .chamfer-sm .chamfer-lg .chamfer-diag .chamfer-tab .chamfer-none-edge`; knobs `--ch --ch-tl --ch-tr --ch-br --ch-bl --ch-edge --ch-w`.
  - Rules: a chamfered element must not scroll itself, owns its `::after`, gets shadows only through a `.lift` / `.lift-sm` wrapper (filter drop-shadow), and focus thickens the edge to `--focus` at 2px.
- **Square 6x6 LEDs** for state. Running glows. Needs-you breathes on `--beacon-period` 2.4s. Nothing flashes.
- **Pixel font** (Silkscreen) only for eyebrows, signs and the wordmark: 10px, uppercase, letter-spacing .08em, no antialiasing.
- **Honest confidence:** the 20-segment Gauge shows four confidence states that stay distinguishable in grayscale. Live and high are solid. Estimated is hatched and labelled "~". Stale is desaturated with a clock. Unknown is dotted with "?". Rule: never present an estimate as fact.
- **Explainability:** signed `FactorBars` behind every "Why?" (`src/features/explain`).
- **Priority ladders** P0-P4 (`--pri-0..4`).
- **Command bar** has a block caret and field-coloured underlines. A mirror layer sits behind a transparent textarea (`src/features/intake/segments.ts`).
- **Demo workspace** is marked with hazard tape and dashed SIM tags.
- **"Stage surfaces"** (`src/styles/stage.css`) hold user imagery. An inset stage, a flat `--veil` band, a `.checker` transparency pattern, a `--hit` 24px minimum target, brand colour only as data, `CopyChip`, `Ring`.
- **Never** confetti, coins, streaks or XP. A calm celebrate state exists ("Nothing needs you. The city is handling it.").
- **Offline-first:** no external font loading (bundled `@fontsource` packages), loopback-only service.

**Localisation stance:** English only, Indian-first number and currency formatting (see Localisation).

**Second design register:** the repo also ships *generated* design languages for outputs, separate from the app UI. They are 12 website personalities and 10 deck/report languages (detail under Module notes). The app's own look is not used for generated sites or decks.

## Tokens

Source files: `src/styles/tokens.css` (253 lines), `src/styles/base.css`, `src/styles/stage.css`. Dark is the default `:root`; light overrides live under `:root[data-theme="light"]`.

### Typography

| Token | Value | Notes |
|---|---|---|
| `--font-ui` | "Inter Variable" | body; `font-feature-settings: "cv11","ss01","ss03"` |
| `--font-display` | "Space Grotesk Variable" | headings |
| `--font-mono` | "JetBrains Mono Variable" | `.mono` / `.num`: tabular-nums + "zero" |
| `--font-pixel` | "Silkscreen" | eyebrows, signs, wordmark only |
| body | 13px / 1.45 | |
| headings | weight 600, lh 1.2, ls -0.01em | `.h1` 24px/1.15/-0.02em, `.h2` 18px, `.h3` 15px |
| `--text-2xs..hero` | 10, 11, 12, 13, 15, 18, 24, 32, 56 px | 2xs xs sm md lg xl 2xl 3xl hero |

Fonts are imported in `src/main.tsx`: `@fontsource-variable/inter`, `@fontsource-variable/space-grotesk`, `@fontsource-variable/jetbrains-mono`, `@fontsource/silkscreen/400.css`.

### Spacing, radius, size, layout

| Token | Value |
|---|---|
| `--s-1,2,3,4,5,6,8,10` | 4, 8, 12, 16, 20, 24, 32, 40 px |
| radius xs / sm / md | 2 / 4 / 6 px |
| chamfer / chamfer-sm / lg | 8 px / 5 px / 1.5x |
| control height sm / md / lg | 26 / 32 / 40 px |
| `--hit` (min target) | 24px (`stage.css`) |
| topbar / nav (closed, open) / rail / dock / ticker | 52 / 60 (184) / 272 / 232 / 26 px |
| `--tile-gap` | 6px |

### Motion and z-index

| Token | Value |
|---|---|
| ease-out | `cubic-bezier(.2,.8,.2,1)` |
| ease-in-out | `cubic-bezier(.65,0,.35,1)` |
| `--dur-fast / --dur / --dur-slow` | 120 / 180 / 320 ms |
| beacon period | 2.4s |
| z-index | world-overlay 10, dock 20, drawer 40, modal 60, toast 80, command 90 |

Anything that loops carries the `.loop` class so the motion setting can stop it. Under `prefers-reduced-motion`, and under the Reduced / Static settings, the duration tokens go to 0ms.

### Colour: neutrals and roles (dark / light)

| Token | Dark "Night Grid" | Light "Blueprint Paper" |
|---|---|---|
| `--bg` | #070b16 | #efe9dd |
| `--bg-2` | #0a1020 | #f4efe5 |
| `--panel` | #0d1426 | #faf7f0 |
| `--raised` | #121b32 | #ffffff |
| `--raised-2` | #18233f | #f6f1e7 |
| `--inset` | #080d1b | #ebe4d6 |
| `--line` | #1c2745 | #ddd3c1 |
| `--line-strong` | #2a3960 | #c6b9a2 |
| `--line-ui` (3:1 control border, WCAG 1.4.11) | #5a6b96 | #8a7d62 |
| `--text` | #e8edf8 | #15203a |
| `--text-2` | #b9c3da | #334062 |
| `--muted` | #7f8bab | #585c6c |
| `--faint` (raised from #56617f to hit 4.5:1) | #7a86a6 | #5c6070 |
| `--scrim` | #03060dcc | #1a1f2c99 |
| `--action` | #ff8a3d | #e2621b |
| `--action-hover` | #ffa262 | #f07a36 |
| `--action-ink` | #1a0d04 | #fffaf3 |
| `--focus` | #7dd3fc | #1f6fd1 |
| `--link` | #9cc7ff | #1f5fb5 |
| `--selection` | #2a3f6e | #cfe0ff |

### Colour: state (`--st-*`), confidence (`--conf-*`)

| Token | Dark | Light |
|---|---|---|
| st-running | #4ade80 | #116b33 |
| st-validating | #38bdf8 | #035f92 |
| st-waiting | #f5c542 | #7f5400 |
| st-needs | #fb7185 | #b3113a |
| st-queued | #a5b4fc | #4f46e5 |
| st-complete | #86efac | #14532d |
| st-failed | #f87171 | #a81b1b |
| st-idle | #94a3b8 | #555d6c |

Confidence (dark): live #4ade80, high #7dd3fc, estimated #f5c542, stale #94a3b8, unknown #56617f. Light values are re-inked in the same block.

### Colour: domain families (dark values; every family is re-inked in light)

| Family | Tokens |
|---|---|
| Districts `--d-*` | intake #f5c542, research #56d4f5, thinking #b39dff, code #ff8a3d, creative #ff7ab6, quality #5ef0a6, dispatch #ffd166, power #7dd3fc, night #8b9dff, api #ffcc4d, control #e8edf8, maintenance #f87171, archive #64748b, local #c4b5fd |
| Providers `--p-*` | claude #e8a87c, codex #8ee6c4, antigravity #7aa7ff, cursor #f0abfc, ollama #d6d3ff, anthropic-api #f0c987, openai-api #a0f0d8, freellm #c8f08a, internal #a5b4fc |
| Priorities `--pri-0..4` | #fb7185, #ff8a3d, #e8edf8, #7f8bab, #8b9dff |
| Intake fields `--f-*` (base.css) | priority #ff8a3d, deadline #f5c542, quality #5ef0a6, cost #ff7ab6, project #e0b0ff, provider #56d4f5, kind #b39dff, privacy #a3b8d1, background #8b9dff, check #b8e986 |

Derived tints use `color-mix(in srgb, var(--X) 12-14%, transparent)` (`--tint-action/focus/danger/needs/ok/warn`). `--hover` and `--press` are the text colour at 6% and 10%.

### Elevation, patterns, stage

| Token | Dark | Light |
|---|---|---|
| `--shadow-1` | `0 1px 0 #ffffff08 inset, 0 2px 6px #0006` | `0 1px 2px #3a2f1a14` |
| `--shadow-2` | `0 1px 0 #ffffff0a inset, 0 10px 30px #000a` | `0 12px 30px #3a2f1a26` |
| `--glow-running` | `0 0 8px #4ade8099` | none |
| `--glow-needs` | `0 0 10px #fb718599` | none |
| `--lift` (base.css) | `drop-shadow(0 12px 28px #000000b3) drop-shadow(0 2px 4px #0006)` | `drop-shadow(0 12px 24px #3a2f1a2e) drop-shadow(0 1px 2px #3a2f1a1f)` |
| `--lift-sm` (base.css) | `drop-shadow(0 6px 14px #0009)` | `drop-shadow(0 4px 10px #3a2f1a26)` |
| `--hatch` | repeating-linear-gradient 135deg, 2px/5px | |
| `--check-a / --check-b` | #10182c / #0c1324 | #d9d0bd / #e7dfce |
| `--veil` / `--veil-ink` | #000000b8 / #fff | #1a1f2cb8 |
| `--ring-track` | = `--line-strong` | |

### Breakpoints and density

JS source of truth: `src/app/useViewport.ts`. At 1200px and below the quota rail becomes an overlay. At 1100px the top bar goes narrow. At 900px and below it is a phone layout (bottom nav, dock as a sheet). Other `@media` widths in CSS: 1180, 1000, 760, 720, 700, 640, 520, plus `max-height: 760`. Electron minimum window is 900x620. Page frames use container queries (`@container op (max-width: 980px)`). Density: DataTable rows 28px dense vs 34px default, header 30px.

### Other token systems in the repo (data-driven, not CSS)

- **Generated site tokens** (`server/site/tokens.ts`): 17 colour roles (paper, surface, ink, mute, rule, accent, accentText, onAccent, control, secondary, secondaryText, night*). Four tones (paper / surface / night / accent) switch through `[data-tone]`, which sets `--bg --fg --fg2 --line --pop --poptext --ctl --focus`. Contrast pairs enforced by `PAIR_RULES`: ink 7:1, mute and accentText 4.5:1, control 3:1, onAccent 4.5:1.
- **Fluid type and space** (`server/site/type.ts`): Utopia clamp scale 360 to 1440px, steps -2..5 plus display-l / display-xl. `SPACE_STEPS` 3xs..3xl = 2, 4, 8, 12, 20, 32, 52, 84, 136px at ratio 1.55. Gutter 16 to 48px.
- **Brand export** (`shared/brandExport.ts`): DTCG JSON (2025.10), CSS custom properties, Tailwind v4 `@theme`, with an 11-step ramp (50 to 950) per brand colour.

## Theming mechanism

- **Attributes:** `<html data-theme="dark|light">` and `<html data-motion="full|reduced|static">`. Motion also adds the classes `motion-reduced` / `motion-static`.
- **`src/lib/theme.ts`:**
  - `applyTheme` updates `meta[name=theme-color]` (#efe9dd light / #070b16 dark).
  - Persists to localStorage keys `harness.theme` and `harness.motion`.
  - `initTheme()` runs before first paint (called from `src/main.tsx`).
  - `useThemeSync()` follows the workspace `Settings.theme` / `Settings.motion`.
  - `effectiveMotion` caps "full" to "reduced" when the OS asks for reduced motion.
  - `cssVar()` reads a token in JS. `useAppliedTheme` / `useAppliedMotion` observe the attribute through a MutationObserver.
- **No first-paint flash:** `index.html` inlines the html background for both themes and `theme-color` #070b16.
- **Canvas and overlay surfaces re-pin dark tokens.** Night Shift (`.ns` re-declares its token block) and share cards (`src/features/share/kit.ts`, constant `C` mirrors tokens) are always dark. Documented in code as intentional; it is a hand-copy, not a token read (see Inconsistencies).
- **Guarded by tests** (`tests/pages/theme-css.test.ts`): light-theme and dark-theme text tokens at 4.5:1 on every surface, `--line-ui` at 3:1, stage tokens exist in both themes, light gauge overrides never beat filled / held / estimated specificity, checker from tokens not hex.
- **Third axis:** the World canvas (Pixi) has its own day/night sky and a hex palette `PAL` in `src/world/render/palette.ts` (sky in `src/world/render/sky.ts`, day cycle model in `src/world/model/daylight.ts`) (grass 0x8fce5c, road 0x414a5e, cream 0xf3e4c4, peach 0xf5b99b, coral 0xee907a, powder 0xa8c8e8, mint 0xa8dcc6, lilac 0xc6b9ea, slate 0x5d677e, lit 0xffd584; `faces()` returns lit top / mid left / dark right).
- **No CSS framework.** No Tailwind, no CSS-in-JS, no theming library. Plain custom properties with the `ui-` class prefix.

## Component inventory

All in `src/components/ui/` unless stated. Barrel `index.ts`; inventory `README.md`; living styleguide at `#/styleguide` (`Styleguide.tsx` 2031 lines, `StyleguideVisual.tsx`). CSS in `styles/controls.css` (988 lines), `display.css` (1132), `surfaces.css` (882), `visual.css` (215), `styleguide.css` (450). Total about 7,474 lines of TSX. Generality is 1 (domain-locked) to 5 (drop into any app).

| Component | File | Props / variants | States and a11y | Deps | Gen. |
|---|---|---|---|---|---|
| Button | `Button.tsx` | variants primary / secondary / ghost / danger; sizes sm / md / lg; `loading` (LED loader), `icon`, `iconRight`, `kbd`, `block` | hover, press, focus ring, disabled, loading; primary has inset key-cap shadow, weight 650; chamfer-diag shape | `Loader`, `cx` | 4 |
| IconButton | `Button.tsx` | `label` required (becomes aria-label and tooltip), `pressed`, `badge` | aria-pressed | `Tooltip`, `Kbd` | 5 |
| LinkButton | `Button.tsx` | Button styling on an anchor (hash routes) | native link semantics | none | 4 |
| Loader | `Button.tsx` | three square LEDs chasing, `steps(1)` | respects `.loop` / motion setting | none | 3 |
| Switch | `Switch.tsx` | breaker styling; 32x18, sm 26x15 | `role=switch` | `cx` | 4 |
| Checkbox | `Switch.tsx` | `indeterminate` | native input | none | 4 |
| Segmented | `Segmented.tsx` | radio group, arrow keys | `role=radiogroup`, roving focus | none | 5 |
| Select | `Select.tsx` | custom listbox, type-ahead, generic over string or number | `aria-expanded`, keyboard | `Popover`, `renderIcon` | 4 |
| Popover | `Popover.tsx` | anchored, flips, clamps, follows scroll | outside-press close, Esc, `tabbables` | `useAnchoredPosition`, `Portal`, `useOutsidePress` | 5 |
| Menu | `Menu.tsx` | `role=menu`, type-ahead, danger items | arrow keys, Esc returns focus | `Popover`, `Kbd` | 5 |
| Tooltip | `Tooltip.tsx` | shows on hover and focus | rule: never put essential info only in a tooltip | `Portal`, `useAnchoredPosition` | 5 |
| Field | `Field.tsx` | label, hint, error | `role=alert` on error, `aria-invalid`, `aria-describedby` | none | 5 |
| Input / TextArea | `Field.tsx` | TextArea autosizes | | none | 5 |
| NumberField | `Field.tsx` | stepper; Shift = x10, PageUp / PageDown | keyboard stepping | none | 5 |
| DateTimeField | `Field.tsx` | ISO in and out, `showRelative` | | none | 4 |
| Tabs / TabPanel | `Tabs.tsx` | roving tabindex | `role=tablist/tab/tabpanel` | none | 5 |
| Panel | `Panel.tsx` | eyebrow, count marker, tone strip, scroll, surface panel / raised / inset; chamfered | head min-height 40, body padding 12/14/14 | `toneColor` | 4 |
| Divider | `Panel.tsx` | | | none | 5 |
| DataTable (+ Table, THead, TBody, TR, TH, TD) | `DataTable.tsx` (imports `Checkbox` from `Switch.tsx`) | sortable columns; J / K / Home / End navigation; Enter opens; Space / X selects; row tone stripe; dense vs default rows; `minTableWidth` column hiding; `data-row-ignore` | `aria-sort`, roving rows | `useListNavigation` | 4 |
| Modal | `Overlay.tsx` | sizes sm 420 / md 560 / lg 760 / xl 1040; chamfer-lg | focus trap, Esc closes top-most only, exit animation, scrim blur 8px | `useFocusTrap`, `usePresence`, `Portal` | 5 |
| ConfirmDialog | `Overlay.tsx` | `danger` | danger starts focus on Cancel | Modal | 5 |
| Drawer | `Overlay.tsx` | right slide, 440 default, 200ms exit | focus trap | `useFocusTrap`, `usePresence` | 5 |
| ToastViewport + `src/lib/toast.ts` | `Toast.tsx` | levels info / success / warning / error; optional action button (`t.action`); coalesces repeats to "xN"; max 5; durations info/success 4500, warning 7000, error 9000; 10-segment fuse pauses on hover or focus; 384px wide, bottom-right above the ticker | error uses `role=alert`; others polite | `Button`, `IconButton`, `Portal` | 5 |
| Notice | `Display.tsx` | info / success / warning / error, compact, dismiss | | none | 5 |
| Stat | `Display.tsx` | sizes sm to hero, delta, led | | none | 5 |
| Countdown, RelativeTime | `Display.tsx` | live ticking via `useNowMs(1000)` | | `src/lib/store.ts` (`useNowMs`), `src/lib/format.ts` | 3 |
| Money | `Display.tsx` | INR or USD, compact | tabular numerals | `src/lib/format.ts` | 4 |
| EmptyState | `Display.tsx` | tone neutral / celebrate | | none | 5 |
| Skeleton | `Display.tsx` | scanning bar, carries `.loop` | stops under reduced motion | none | 5 |
| Chip | `Display.tsx` | field-coloured, removable, overridden dot | | none | 4 |
| Led | `Status.tsx` | square 6x6; running glows, needs-you breathes | colour is never the only cue (paired with label) | none | 3 |
| StatusPill | `Status.tsx` | task and job kinds | | `labels.ts` | 3 |
| PriorityTag | `Status.tsx` | P0-P4 signal ladder | | none | 3 |
| ConfidenceBadge | `Status.tsx` | live / high / estimated / stale / unknown | readable in grayscale | none | 3 |
| Badge, Tag | `Status.tsx` | Tag has pixel and dashed forms | | none | 5 |
| ProviderBadge, DistrictTag, ProjectTag | `Identity.tsx` | | | domain colours | 1 |
| Gauge | `Gauge.tsx` | 20 segments; reserved / hollow; orientation; pure `gaugeSegments()` | four confidence states distinguishable | none | 4 |
| ProgressBar | `Gauge.tsx` | 24 segments, indeterminate scan | `role=progressbar` | none | 4 |
| Ring | `Ring.tsx` | track from `--ring-track` | | none | 4 |
| Sparkline | `Charts.tsx` | SVG with gaps, step, markers; pure `sparkPaths` | | none | 5 |
| FactorBars / FactorBar | `Charts.tsx` | signed, diverging bars | | none | 4 |
| Swatch | `Swatch.tsx` | chip / bar / card | | none | 4 |
| CopyChip | `CopyChip.tsx` | click copies, Shift+click alternate form | announces via live region | `announce` | 5 |
| Checker | `Checker.tsx` | transparency pattern from `--check-a/b` | | none | 4 |
| Kbd | `Kbd.tsx` | mac and pc glyphs | | `formatKeys` from `src/lib/shortcuts.ts` | 5 |
| `announce()` | `announce.ts` | polite live-region helper | | none | 5 |
| `useListNavigation` | `useListNavigation.ts` | roving focus, J / K | | none | 5 |
| `useReorder` + `reorder.ts` | `useReorder.ts` | drag with 4px threshold, keyboard, menu alternative (WCAG 2.5.7); pure helpers tested in `tests/pages/reorder.test.ts` | | none | 5 |
| internals | `internal.tsx` | `cx`, `Portal` (into `#harness-layer`), `useFocusTrap`, `useAnchoredPosition`, `usePresence`, `useOutsidePress`, `useControllable`, `mergeRefs` | | react | 5 |

App-level (non-primitive) UI: `src/app/NavRail.tsx` (18 nav items with lucide icons, `g <key>` shortcut hints), `BottomNav`, `TopBar.tsx`, `Dock.tsx`, `Ticker.tsx`, `ShortcutSheet.tsx`, `WorkspaceSwitcher.tsx`, `Connection.tsx` (BootScreen, ConnectionBanner), `DemoOffBanner.tsx`, `NotFound.tsx`, `NightShiftControl.tsx`. Domain widgets: `src/app/panels/{JobCard,PlanList,Approvals}.tsx`, `src/features/*` (see Module inventory).

Icon set: `lucide-react` 0.468 (the only icon dependency). The mark is `public/taskmith.svg` (22x22 viewBox: chamfered orange plate #ff8a3d with a city glyph in #1a0d04). The wordmark text "TASKMITH" is live text in `src/app/TopBar.tsx` styled by `.app-wordmark__text` in `src/styles/app.css` (pixel font, 14px, letter-spacing 0.14em, uppercase, no font smoothing).

## Layouts and page templates

- **App frame** (`src/app/Shell.tsx`): CSS grid with areas `"top top top" / "nav main rail" / "tick tick tick"`. Columns: nav 60px (184px expanded) | main | quota rail 272px. Rows: top bar 52px | main | ticker 26px.
  - Skip-link to main content.
  - Pages are lazy routes under `Suspense` with a `PageLoader`.
  - The city page stays mounted once visited.
  - Under 1200px the quota rail becomes `RailOverlayPanel`, a non-modal dialog (focus in, Esc closes, focus returns). On phone the dock becomes `DockSheet` and `BottomNav` appears: 4 primary items (city, home, work, needs) plus a "More" Menu.
- **Router:** hash router (`src/lib/routes.ts`), routes like `#/home`, `#/styleguide`. `ROUTE_TITLES` set `document.title` to `<Route> · Taskmith`. `NotFound.tsx` for unknown routes.
- **Operations page frame** (`src/styles/app.css` around line 1724): `.op` (container-type inline-size, max-width 1560px, padding 22/24/48, gap 18) containing `.op-head` (eyebrow with a 6x6 orange square + h1 + lede at max 78ch + actions, bottom hairline) and `.op-grid` / `.op-grid--2` (1.5fr / 1fr) / `.op-grid--halves`, collapsing at `@container op (max-width: 980px)`. Used by Home, Work, Needs You, Job.
- **Pages** (`src/pages/`): Home (mission control with counters, active work, capacity at risk, upcoming resets, deadline risk), Work (table with tabs), NeedsYou (decision inbox), Capacity, Projects (+ Project* sub-pages), BrandBook, Todos, Decisions, Memory, Skills, Prompts, Improve, Artifacts, Designs, Activity, Integrations, Connections, Connect, Settings (3209 lines, the largest), Workflows, Plugins.
- **Overlay templates:** Modal (4 sizes), Drawer (right), command bar (`CommandPanel`, z-index 90), ShortcutSheet ("?"), ShareDialog, NightShiftOverlay (full-screen), ExplainDrawer ("Why?").
- **Documentation page template:** `Styleguide.tsx` sections of `section.sg-section` with a token hero.
- **World page:** `src/app/CityPage.tsx` mounts the Pixi canvas with a hidden accessible building list and a no-WebGL fallback.
- **Print / export templates:** `src/features/artifacts/pdfDoc.ts` (print CSS), share cards 1200x675 (canvas), deck and report outputs (see Module notes).

## UX patterns

- **Optimistic and async actions:** `src/lib/actions.ts` wraps every mutation so it never throws. It resolves to the result or `null`, toasts the server's message on failure, and re-fetches the snapshot if the live stream is down. `useAction(fn)` returns `[trigger, pending]`, ignores re-entry while busy and is unmount-safe (lines 939-965). The live stream normally delivers the new state within about 250 ms.
- **Forms:** `Field` wraps label, hint and error. `NumberField` has Shift x10 stepping. Draft store and history for the command bar (`src/features/intake/`, `src/lib/savedRequests.ts`, `src/lib/history.ts`).
- **Empty and loading:** `EmptyState` (neutral and celebrate), `Skeleton` with a scanning bar, `PageLoader`, `BootScreen`. The all-clear state on Needs You is the celebrate variant.
- **Toasts:** coalescing, capped at 5, durations by severity, fuse bar pauses on hover or focus, errors use `role=alert` (`src/lib/toast.ts`, `Toast.tsx`).
- **Destructive confirm:** `ConfirmDialog` with `danger`; focus starts on Cancel. `Menu` danger items.
- **Keyboard:** registry in `src/lib/shortcuts.ts`.
  - Chords like `mod+k` and sequences like `g h` (1200 ms timeout).
  - Never fire while typing. Suppressed inside `aria-modal` unless `allowInModal`.
  - `formatKeys` renders mac or pc glyphs. `useShortcutListing` feeds the "?" sheet.
  - Bindings: mod+K command bar, N new job, backtick toggles World / Ops, G then a letter navigates, "?" sheet, J / K lists, "." pauses the scheduler.
  - Needs You also takes 1-4 for decision options.
- **Lists:** J / K / Home / End, roving tabindex, Enter opens, Space / X selects (`useListNavigation`, `DataTable`).
- **Drag with alternatives:** `useReorder` always offers keyboard and menu equivalents (WCAG 2.5.7).
- **Mobile:** bottom nav, dock as sheet, rail as overlay, `--hit` 24px minimum target, column hiding in tables via `minTableWidth`.
- **Accessibility:** skip link, focus-visible ring in `--focus`, `announce()` live region, focus trap with return, focus-state edge thickening on chamfers, WCAG 1.4.11 control borders (`--line-ui`), colour never the only cue, hidden accessible building list for the canvas. Contrast ratios guarded by tests.
- **Performance:** World caps animated objects at about 150, caches static layers, pauses the ticker when hidden. `src/world/render/gpu.ts` detects software GL: MSAA off and batch texture slots capped at 4 (about 13 to about 21 fps). The Gallery uses a justified layout plus a virtual scroll window (`src/features/gallery/justified.ts`, `useScrollWindow.ts`). Pages are lazy loaded. Night Shift deliberately uses an opaque scrim instead of blur over the WebGL canvas.
- **Realtime:** state arrives over a live stream into a custom store read with `useSyncExternalStore` (`src/lib/store.ts`); `ConnectionBanner` shows when the stream drops.
- **Safe rendering:** artifact markdown passes through `marked` then `dompurify`; page previews run in a sandboxed iframe (`src/features/artifacts/`).
- **Onboarding:** checklist derived from live state (`onboardingModel` in `src/features/onboarding/steps.ts`), not a stored wizard.

## Content and copy

- **Tone:** precise, calm, plain language, first-person-free. Examples from the product: "Nothing needs you. The city is handling it." Setting labels such as "Subscriptions first" and "Never use paid API capacity" (`src/lib/labels.ts`). No exclamation-driven cheer, no gamification vocabulary.
- **Honesty markers:** `~72%` for an estimate, `72%·stale`, `Unknown`; `≈` for approximate money (`confidenceLabel` in `src/lib/format.ts`).
- **Format rules** (`src/lib/format.ts`, tested by `tests/foundation/format.test.ts`):
  - Numbers: `num` with western or Indian grouping.
  - Money: INR with Indian grouping ("₹12,34,567") and compact K / L / Cr; USD compact K / M / B. Negative uses U+2212 minus.
  - Time: 24-hour clock; countdown "3h 12m"; `relTime` "5m ago" / "in 3h" and an absolute date beyond a week; `dayLabel` Today / Tomorrow / weekday / "12 Oct".
  - Also `pct`, `duration`, `bytes`, `plural`, `truncate`, `initials`, `deadlineInfo`, `nightRange`, `fullDate`.
- **Label dictionaries:** `src/lib/labels.ts` maps status to tone (`TONE_VAR`) and holds all user-facing names in one place.
- **Page titles:** `<Route> · Taskmith`.
- **Banned and hedged words for generated copy** (`server/brain/site/slots.ts` `BANNED_PHRASES`, `server/site/qa/lint.ts`):
  - Banned: elevate, unlock, seamless, cutting-edge, best-in-class, revolutionize, game-changer, passionate, solutions, innovative, leverage, empower, journey, world-class, state-of-the-art, welcome to, in today's, one-stop, "take your ... to the next level", supercharge, next-level, robust, streamline, holistic, delve, tapestry, synergy, hassle-free, unparalleled.
  - Hedges flagged: may help you, aims to, the best, leading provider, #1, award-winning.
  - Structure rules: no emoji, no exclamation marks, no rhetorical questions outside FAQ, headlines at most 8 words, no unsupported numbers, prices or credentials (claim lint).
  - Pipeline rule: code decides layout, CSS and SEO; the model only fills text slots (about 73% fewer output tokens, per the docs).
- **Docs voice:** `CLAUDE.md` / `AGENTS.md` (identical) insist "code decides, models only write" (ADR-0001), MADR decision records in `docs/decisions`, a test with every behaviour change, no secrets in the repo.

## Localisation

- **No i18n mechanism.** Strings are inline English in components and `src/lib/labels.ts`; no message catalogues, no locale switch, no pluralisation framework (a small `plural()` helper only).
- **Locale-aware formatting is built in but fixed:** Indian digit grouping and the rupee symbol in `format.ts`; western grouping and USD are alternates. The deck chart engine (`server/report/studio/chart/insight.ts`) has en-IN and en-US number locales.
- **The site generator has a `lang` field** and puts the language name into its prompt (`shared/site.ts`, `server/brain/site/slots.ts`). Generated pages are the only output with any multi-language awareness.
- **Fonts are latin-subset only:** the bank (`shared/fontBank.ts`) ships `latin` .woff at listed weights. No Devanagari, Kannada or Tamil coverage and no RTL layout work despite the Indian-first formatting.
- Time is 24-hour; dates like "12 Oct". There is no timezone setting surfaced in the files read.

## Inconsistencies

1. **Naming drift:** product is Taskmith, code still says Harness. `harness-*` keyframes, `#harness-layer` portal root, `harness.theme` / `harness.motion` storage keys, `window.harnessDesktop`, package name `harness-desktop`, installers `Harness-Setup` and `Taskmith-Setup`. A generic extraction must rename these.
2. **Blur versus software GL:** `.ui-scrim` / `.ix-scrim` use `backdrop-filter: blur(8px)` (added in a polish phase recorded in `progress.md` and `findings.md`), while `src/features/nightshift/nightshift.css` warns that full-screen blur over the WebGL canvas stalls software-GL machines and uses an opaque `rgba(3,6,13,.9)` scrim there. Two policies coexist.
3. **Hand-copied dark hex:** Night Shift (`.ns` token block) and share cards (`src/features/share/kit.ts` constant `C`) duplicate dark token values instead of reading them, so a token change does not reach them.
4. **Domain-named tokens:** the semantic layer is `st-*`, `d-*`, `p-*`, `f-*`, `conf-*`. There are no generic success / warning / danger / info roles; those are reached through status tone maps (`TONE_VAR`) and `--tint-*`. Not portable as-is.
5. **Contrast regressions that happened:** `--faint` was 2.98:1 on `--panel` and was raised to #7a86a6 (from #56617f); `--conf-unknown` still sits at #56617f (a data colour, not text). A light-theme gauge override once beat the filled state by CSS specificity (now test-guarded).
6. **Per-feature CSS sprawl** beside the primitives: `src/styles/app.css` (2480 lines), `pages.css` (1930), `memory.css` (1448), `src/features/job/job.css` (1444), `src/features/brand/brand.css` (2294), `src/features/intake/intake.css` (1275), `src/features/artifacts/artifacts.css` (1268). Many pages hand-roll what the `ui-` library already covers.
7. **No single breakpoint token set:** widths 520, 640, 700, 720, 760, 900, 1000, 1100, 1180, 1200 appear in CSS and `useViewport.ts` without shared names.
8. **Brand-distinctive features resist generalisation:** chamfer `clip-path` forbids element scroll and box-shadow (needs wrapper filters), and the pixel font has to be hand-sized.
9. **English only, Indian-first formats hard-coded** (see Localisation); latin-only font coverage.
10. **Giant files:** `Settings.tsx` 3209 lines, `Styleguide.tsx` 2031, `CommandPanel.tsx` 1033. They are hard to extract from without splitting.
11. **UI test shape:** the 36 files under `tests/pages` and the `tests/shell` / `tests/foundation` suites test models, pure helpers and CSS text. No per-component DOM render tests were seen in the listing; interaction coverage comes from Playwright scripts (`scripts/e2e.mjs`, `scripts/aha.mjs`) and the Electron smoke test.
12. **Essential info must not live only in tooltips** is a stated rule (README) but is enforced by review, not by a lint.

## Module inventory

Scores: reuse 5 = needed in nearly every app; maturity 5 = tests plus production evidence plus documented lessons; coupling = tie to this repo's domain; effort = extract and generalise.

| id | category | paths | reuse | maturity | coupling | effort |
|---|---|---|---|---|---|---|
| night-grid-tokens | design-tokens-theme | `src/styles/tokens.css`, `base.css`, `stage.css` | 5 | 4 | medium | M |
| theme-motion-switcher | design-tokens-theme | `src/lib/theme.ts`, `index.html` | 5 | 4 | low | S |
| chamfer-surface-kit | design-tokens-theme | `src/styles/base.css` (chamfer, lift, grid-bg) | 3 | 4 | medium | S |
| contrast-solving-palette | design-tokens-theme | `server/site/tokens.ts`, `server/report/studio/palette.ts`, `shared/color.ts` | 5 | 5 | low | M |
| fluid-type-space-scale | design-tokens-theme | `server/site/type.ts` | 5 | 5 | low | S |
| font-bank | design-tokens-theme | `shared/fontBank.ts`, `shared/brandFonts.ts`, `scripts/list-font-bank.mjs` | 4 | 4 | low | M |
| brand-kit-token-export | design-tokens-theme | `shared/brandExport.ts` | 4 | 4 | low | S |
| design-language-presets | design-tokens-theme | `server/site/personalities/`, `server/report/studio/languages/` | 4 | 4 | low | M |
| ui-controls-core | ui-component | `src/components/ui/{Button,Switch,Segmented,Select,Tabs,Kbd}.tsx`, `styles/controls.css` | 5 | 4 | low | M |
| ui-form-fields | forms-validation | `src/components/ui/Field.tsx` | 5 | 4 | low | S |
| use-action-pending-toast | forms-validation | `src/lib/actions.ts` (`useAction`, wrapper pattern) | 4 | 4 | medium | S |
| ui-overlay-system | ui-component | `src/components/ui/{Overlay,Popover,Menu,Tooltip,internal}.tsx`, `styles/surfaces.css` | 5 | 4 | low | M |
| toast-notice-system | ui-component | `src/lib/toast.ts`, `src/components/ui/Toast.tsx`, `Display.tsx` (Notice), `announce.ts` | 5 | 4 | low | S |
| data-table-keyboard | ui-component | `src/components/ui/{DataTable.tsx,useListNavigation.ts,useReorder.ts,reorder.ts}` | 5 | 4 | low | M |
| status-vocabulary | ui-component | `src/components/ui/{Status,Identity}.tsx`, `src/lib/labels.ts` | 3 | 4 | high | M |
| display-readouts | ui-component | `src/components/ui/{Display,Panel,Ring,Swatch,CopyChip,Checker}.tsx` | 5 | 4 | medium | S |
| confidence-gauge-sparkline | analytics-reporting | `src/components/ui/{Gauge,Charts}.tsx` | 4 | 4 | medium | S |
| shortcut-registry | ui-component | `src/lib/shortcuts.ts`, `src/app/{ShortcutSheet,GlobalShortcuts}.tsx` | 5 | 4 | low | S |
| format-library | other | `src/lib/format.ts`, `tests/foundation/format.test.ts` | 4 | 4 | low | S |
| styleguide-living-docs | dev-process-agents | `src/components/ui/{Styleguide,StyleguideVisual}.tsx`, `styles/styleguide.css`, `README.md` | 4 | 4 | low | M |
| app-shell-grid | app-shell-desktop-mobile | `src/app/{Shell,NavRail,TopBar,Dock,Ticker,Connection,DemoOffBanner,NotFound}.tsx`, `useViewport.ts`, `uiStore.ts` | 5 | 4 | medium | L |
| hash-router | app-shell-desktop-mobile | `src/lib/routes.ts`, `src/app/App.tsx` | 4 | 4 | low | S |
| desktop-shell-electron | app-shell-desktop-mobile | `electron/{main,platform,preload}.cjs`, `scripts/desktop-smoke.cjs`, `scripts/mac-after-pack.cjs` | 4 | 4 | medium | L |
| page-frame-op-pattern | layout-page-template | `src/styles/app.css` (`.op`, `.op-head`, `.op-grid`) | 5 | 4 | low | S |
| needs-you-inbox | layout-page-template | `src/pages/NeedsYou.tsx`, `src/app/panels/Approvals.tsx` | 3 | 4 | high | M |
| onboarding-checklist | layout-page-template | `src/features/onboarding/` | 4 | 3 | medium | S |
| command-bar-intent-editor | forms-validation | `src/features/intake/` | 2 | 4 | high | L |
| site-generator-engine | content-seo-marketing | `server/site/`, `shared/site.ts`, `shared/siteSections.ts`, `server/brain/site/` | 4 | 5 | medium | L |
| site-qa-tells-copy-lint | content-seo-marketing | `server/site/qa/`, `server/brain/site/slots.ts` | 4 | 5 | low | M |
| deck-report-studio | documents-pdf-export | `server/report/studio/` (except `chart/`), `src/features/report/` | 4 | 4 | medium | L |
| chart-engine-insight | analytics-reporting | `server/report/studio/chart/` | 5 | 4 | low | M |
| markdown-artifact-renderer | documents-pdf-export | `src/features/artifacts/` (`markdown.ts`, `highlight.ts`, diff, `pdfDoc.ts`, `readAloud`) | 4 | 4 | low | M |
| share-card-canvas-kit | documents-pdf-export | `src/features/share/` | 3 | 4 | medium | M |
| night-shift-report-overlay | domain-vertical | `src/features/nightshift/` | 2 | 3 | high | S |
| world-isometric-city | domain-vertical | `src/world/`, `src/app/CityPage.tsx`, `world-dev.html` | 2 | 4 | high | L |
| job-dag-stepper-timeline | domain-vertical | `src/features/job/`, `src/features/timeline/` | 3 | 4 | high | L |
| explain-why-drawer | domain-vertical | `src/features/explain/`, `ui/Charts.tsx` (FactorBars) | 3 | 4 | medium | S |
| capacity-quota-rail | domain-vertical | `src/features/capacity/` | 2 | 4 | high | M |
| brand-book-and-health | content-seo-marketing | `src/features/brand/`, `shared/{brandHealth,brandLexicon,logoGeometry}.ts` | 4 | 4 | medium | L |
| image-analysis-toolkit | storage-media | `shared/imageAnalysis.ts`, `shared/vendor/thumbhash.ts` | 3 | 4 | low | S |
| creative-engine-knowledge | ai-llm | `server/brain/creative/`, `server/engine/creative/` | 3 | 4 | medium | L |
| gallery-justified-virtual-grid | ui-component | `src/features/gallery/` | 3 | 4 | medium | M |
| design-editor | domain-vertical | `src/features/design/` | 2 | 3 | high | L |
| theme-css-contrast-tests | testing-qa | `tests/pages/theme-css.test.ts`, `scripts/e2e.mjs`, `.github/workflows/ci.yml` | 5 | 4 | low | S |
| brand-wordmark-icon-kit | design-tokens-theme | `public/taskmith.svg`, `src/app/TopBar.tsx` + `app.css` (`.app-wordmark`), `scripts/{genicons.cjs,make-brand.mjs}`, `docs/brand/` | 3 | 3 | medium | S |

## Module notes

**Tokens and theme.** `night-grid-tokens` is the strongest extraction: one CSS file for the dark default and a complete light override, with a documented contrast guard in `tests/pages/theme-css.test.ts`. To generalise, add neutral semantic roles (success, warning, danger, info) on top of the `st-*` set, and move the district / provider / field families into an app layer. `theme-motion-switcher` is already generic apart from the `harness.` storage-key prefix and the `Settings` coupling in `useThemeSync`.

**Contrast-by-construction.** `contrast-solving-palette` (`solvePalette` in `server/site/tokens.ts`, `ensureContrast` / `buildPalette` / `seriesColors` in `server/report/studio/palette.ts`, OKLab/OKLCH in `shared/color.ts`) produces palettes whose pairs pass fixed ratios. `seriesColors` simulates protan, deutan and tritan vision and avoids the violet band (270 to 330 degrees). Golden tests exist (`tests/site/tokens.test.ts`, `tokens-out.test.ts`, `type.test.ts`, `tests/site/golden/` 85 files).

**Type and space.** `fluid-type-space-scale` (Utopia clamp scale) has `typeSpecProblems` guards and a zoom-risk check, so it is the safest reusable type system in the repo.

**Font bank.** 45 open-licence `@fontsource` families, latin subset, a `FLAGGED_FONTS` list of overused defaults, and `fontFileExclusions` that trims the electron-builder package (the `@fontsource` packages for these 45 families weigh 33 MB per `scripts/list-font-bank.mjs`). `tests/runtime/creative-packaging.test.ts` checks package.json carries exactly the bank. Latin only.

**Design-language presets.** 12 website personalities in `server/site/personalities/` (swiss, editorial, soft-local, brutal, monolith, blueprint, gallery, zine, civic, market, menucard, playbill) and 10 deck languages in `server/report/studio/languages/` (blueprint, fieldnotes, gallery, ledger, monument, newsprint, riso, specimen, swiss, terminal). Each is pure data (colours, font pair, radius, motifs, forbidden "tells"). Example values: swiss paper #FAFAF7 accent #E8412B with archivo / work-sans; monolith dark #101214 accent #C9A24A with epilogue; ledger #F6F3EC / #D2381E with newsreader; terminal #14161A / #E8B04A with ibm-plex-mono. Reuse for any app that needs several coherent themes.

**UI primitives.** The `ui-` set is self-contained (only React and CSS). The README states the contract: every control keyboard-operable, colour never the only cue, tooltips never hold essential info. The `#/styleguide` route is the living spec. Gaps for a generic library (not exported from `index.ts`): no standalone Radio (Segmented covers radio groups), no Combobox, no calendar date picker (DateTimeField is a field), no charts beyond Sparkline, Gauge and FactorBars in the app (full charts live in the deck engine instead). `Countdown` and `RelativeTime` import `useNowMs` from `src/lib/store.ts`, and `Kbd` imports `formatKeys` from `src/lib/shortcuts.ts`, so those three are not fully standalone.

**Forms.** `useAction` is the useful pattern: busy re-entry guard, unmount-safe, toast on failure, never throws. It is coupled to `api` and to the harness `Job` types only in the surrounding file, so extract the hook and the wrapper factory.

**App shell.** `Shell.tsx` + `NavRail` + `useViewport` is a complete responsive control-room frame (desktop rail, narrow, phone bottom nav, overlay rail). Coupling is the 18 domain nav items and workspace store; the grid, skip link, lazy routes and overlay-rail behaviour are generic. `desktop-shell-electron` overlaps with the platform lens (sandboxed renderer, loopback service, safeStorage keychain, tray, single instance, powerSaveBlocker); only the UI-facing preload bridge (`pickFolder`, `openPath`, `saveFile`, `savePdf`) belongs here.

**Page templates.** `.op` / `.op-head` / `.op-grid` with container queries is a good generic page template. `needs-you-inbox` shows the decision-card pattern (option keys 1-4, J / K, all-clear celebrate state) but is tied to Approvals.

**Generated-site engine.** About 26k lines under `server/site/` with a spec (`docs/specs/websites.md`). It uses 23 section kinds (header, hero with split / offset / poster / statement / immersive / product variants, facts, list, steps, quote, pricing, faq, team, hours, menu, story, work, gallery, contact, cta, schedule, product-grid, donate, logos, listing, footer, custom) and 15 archetypes. A slot schema drives prompt, validation, WordPress patterns and Shopify schema. Procedural SVG plates (contour, halftone, stripes, tiles, arches, grid-type), SEO, og card, favicon and font embedding are included. The tells linter (`server/site/qa/tells.ts`, ST01-ST17: e.g. ST02 violet/blue gradient, ST03 small label above most headings, ST05 three equal cards, ST09 centred hero with two buttons, ST11 cream plus warm accent, ST12 pill buttons, ST14 fade-up on every section, ST15 hedging / superlative copy) rejects "AI-looking" output. This is the highest-value content module for any marketing-site or landing-page need.

**Deck and report studio.** `server/report/studio/` (88 files): layout recipes (cover, claim, compare, number, process, image, chart), emit to html / svg / png / pptx / sheet, export pdf and pptx, pptx-safe office fonts, QA (rules, tells, autofix, pixels, ink) with a deck tells list (gradient, glow, icon badge, accent rule under title, top-border card, three equal cards, centred everything, default sans, rainbow chart, drop-shadow card, pill tag, stock-photo overlay).

**Chart engine.** 16 kinds in `chart/spec.ts` (column, bar, stacked-column, stacked-bar, line, area, slope, dumbbell, waterfall, bullet, small-multiples, scatter, heat-table, part-to-whole, donut, pie). `select.ts` picks the form from the data. `insight.ts` writes the action-title headline and alt text with no model call. Script helpers `scripts/studio-charts.ts` and `studio-sheet.ts`.

**Markdown and artifacts.** `marked` 18 plus `dompurify` 3.4, a zero-dependency highlighter for TS / JS / Py / HTML / CSS / SQL / Bash / YAML plus JSON, GitHub-style callouts ([!NOTE] etc.), word diff, table-to-CSV (`tests/pages/tables-csv.test.ts`), print CSS for PDF, read-aloud, a sandboxed `PagePreview` iframe and a fullscreen viewer with Esc.

**Share and Night Shift.** The 1200x675 canvas share-card kit (`kit.ts`: palette `C`, fonts `F`, chamfer frame, wordmark, `segGauge`, procedural skyline) is generic if the palette is injected; Night Shift is a branded "WHILE YOU WERE AWAY" summary overlay with an opaque scrim.

**World.** `src/world/` is 57 files, about 18k lines: Pixi 8.21 procedural retro-isometric city with a pure `buildScene` model, camera, input, day/night sky, software-GL fallback, hidden accessible list, dev harness (`world-dev.html`, `src/world/dev.tsx`). Strong craft, essentially a product-specific visual metaphor. Reuse would be for another "living map" product, not a generic module.

**Brand tooling.** `shared/brandHealth.ts` (about 35 deterministic checks), `brandLexicon.ts`, `logoGeometry.ts` (default clear space), `imageAnalysis.ts` (OKLab k-means palette, dhash, ThumbHash) and the `src/features/brand/` UI (Colour, Type, Logo, Voice, Rules, Health, Imagery, Export). Good for any app that stores a brand kit.

**Creative engine.** `server/brain/creative/` (91 files: palettes, type pairs, formulas, hooks, tells, territories; layout compose and recipes; grade / grain / halftone / halation post-processing; contrast, saliency, palette and cohesion QA; render adapters for flux, gemini, gpt, midjourney) plus `server/engine/creative/` (18 files). Knowledge-heavy and tied to the harness model routing.

**Tests that matter for reuse.** `tests/pages/theme-css.test.ts` (contrast and specificity), `tests/pages/reorder.test.ts`, `tests/foundation/format.test.ts`, `tests/site/*` (tokens, type, variants, goldens), `tests/world/*`. Whole suite about 980 `node:test` cases via `tsx --test "tests/**/*.test.ts"`; CI (`.github/workflows/ci.yml`) runs format check, tests, build, e2e, aha e2e and the Electron smoke under xvfb.

## Coverage

Surveyed in depth (read or grepped): `DESIGN.md`, `PRODUCT.md`, `CLAUDE.md` / `AGENTS.md`, `findings.md`, `progress.md`, `task_plan.md`, `docs/ARCHITECTURE.md` section 4, `docs/specs/websites.md`, `docs/specs/reports-decks.md`, `docs/TESTING.md`, `src/styles/*.css` (tokens, base, stage fully; `app.css` head and the `.op` block), `src/components/ui/` (all files; CSS partly), `src/lib/{theme,toast,shortcuts,format,labels,routes,actions}.ts`, `src/app/` (Shell, NavRail, App, useViewport and headers), `src/pages/{NeedsYou,Home}.tsx`, features `{onboarding,intake,share,nightshift,artifacts}` (heads), `src/world/render/{palette,camera,gpu}.ts` (heads), `server/site/` (tokens, type, personalities, qa), `server/report/studio/` (languages, palette, chart spec and insight), `shared/` colour / font / brand helpers, `tests/pages/theme-css.test.ts`, `.github/workflows/ci.yml`, `electron/main.cjs` (head). Rendered the real styleguide route to 5 screenshots.

Skimmed by name or size only: `src/pages/Settings.tsx` (3209 lines), most other pages, `src/features/{job,timeline,explain,capacity,design,gallery,memory,connect,improve,report,terminal}`, `server/brain/creative/` (91 files), `server/engine/creative/`, `src/world/` beyond the render heads, `docs/changes/RD-core`, `docs/decisions`, `docs/research`.

Skipped on purpose (belongs to the platform lens or is not experience): `server/adapters/**`, `server/engine/**` (non-creative), `server/brain/**` scheduler and usage, `server/integrations/{api,mcp,connectors}`, `server/{db.ts,http.ts,index.ts,mcp.ts,secrets.ts,redact.ts,access.ts,remote*.ts,telegram.ts,terminals.ts,control,net,pictures,seed,mediaRoutes.ts}`, `tests/runtime/**` (28 fixtures), `tests/brain` (read only by name: the deck and report tests such as `deck.test.ts`, `reportLayouts.test.ts`, `page-studio.test.ts` exercise the studio), `tests/shell/**` (Electron and store), `scripts/{audit-*,perf,measure,evals,service-auth,sim-upstream-guard,checkpoint.sh,import-*}`, `legacy/v0/**` (31 files, 3.5 MB, the earlier version of the app; not read), `installers/Taskmith-Setup.exe` (binary), `package-lock.json`, `docs/brand/*.png` and `docs/city-style-reference.png` (images, not opened beyond names), `.github/workflows/{macos,windows}-installer.yml`.

Secrets: none seen in the files read. `.env`-type files and the installer binary were not opened.

Rendering note: screenshots came from a scratch copy of `src/`, `shared/`, `server/` (for imports) and `public/` with the repo's pinned font packages. The repo itself was not modified. The dev server started for this has been stopped.
