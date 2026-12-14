# Picasso ("Creative Director") - Experience lens survey

- Repo surveyed: `/home/user/picasso` (read-only), package `creative-director` 0.1.0, Node >=22.
- Product: a multi-brand AI creative production harness for agencies. India-focused (INR, en-IN formats, Hindi/Devanagari in generated assets).
- Lens: EXPERIENCE (visual and interaction layer). Platform concerns (adapters, gates, pipeline, db, auth, jobs) belong to the platform lens.
- Stack: Next.js 15.5 App Router (`next ^15.5.4`), React 19, TypeScript 5.7 strict, Tailwind CSS v4 (`tailwindcss ^4.0.9`, CSS-first, no `tailwind.config`), Radix primitives, class-variance-authority 0.7, cmdk 1.0, sonner 2, next-themes 0.4, lucide-react 0.475, framer-motion 12, zustand 5, vitest 3, Playwright 1.50.
- Evidence method: read the source, then rendered the real app in a scratch copy (`npm ci --ignore-scripts`, `next dev`, Playwright) and captured screenshots. Token values were verified in the browser with `getComputedStyle`. Nothing in `/home/user/picasso` was modified.
- Screenshots (all under `/home/user/Misc/foundry/docs/portfolio/picasso/shots/`): `system-light.png`, `system-dark.png` (real `@/components/ui` primitives rendered in both themes on a throwaway gallery page that exists only in the scratch copy), `landing-hero-light.png`, `landing-chapter-kanva.png`, `landing-mobile.png` (390x844), `login-dark.png`.

## Design language

**One sentence.** Warm paper by day, warm darkroom black by night: one material under two lights, never a cool grey. A saffron "flare" accent, a cool teal "signal" reserved for data and links, and an editorial display voice used once per page. Everything else is dense, quiet, hairline-ruled instrument UI.

Rules the codebase states and (mostly) obeys. The source of truth is `docs/ARCHITECTURE.md` section "The design system" plus comments in `src/app/globals.css`.

| Principle | What it means in practice | Where enforced |
|---|---|---|
| Never write a raw colour | Only semantic tokens (`bg-surface`, `text-ink-2`, `border-line`, `text-flare`, `bg-pass-wash`). Both themes are always defined. | Convention. A grep of `src` finds raw hex only in client data, contrast helpers and the viewport `themeColor`. Zero Tailwind default-palette leaks. |
| Two lights, one material | Neutrals share hue 60-85 (warm) in light and hue 62 in dark. No blue-grey anywhere. | `globals.css` `:root` / `[data-theme='dark']` |
| Flare vs signal | `--flare` (hue 52 light, 62 dark) is the brand and primary-action accent. `--signal` (hue 210/205 teal) is for data and links only. | Convention |
| Tone carried by wash + hairline + dot, never by label text | A status tone is a tinted ground, a hairline border and a dot. The label text stays `--ink`. | `src/components/ui/tones.ts`, `badge-variants.ts` (warn solid breaks it, see Inconsistencies) |
| Radius ladder | Controls `rounded-lg`, panels `rounded-xl`, modals `rounded-2xl`, pills `rounded-full`. "Nothing else." | Convention. Measured: `rounded-lg` x270, `rounded-full` x113, `rounded-xl` x87, but `rounded-md` x24, `rounded` x11, `rounded-none` x11, `rounded-sm` x10 |
| No decorative backgrounds | A blank is a plain surface. `.bg-grid` (44px engineering grid) is only for canvas-like media slots. | Convention |
| Skeletons, never page spinners | `.skeleton` shimmer; `Spinner` is inline-only inside buttons. 27 `loading.tsx` files across 42 pages. | Convention |
| Designed empty states | `EmptyState` requires a headline; copy says what is missing and what happens without it. | Required prop |
| Errors name the measured value | "PAL dE 11.4" chips, cost-cap messages with figures, not "something went wrong". | Convention + labels files |
| Dense type, tabular mono for numbers | 11px (`text-2xs`) is the dominant size (x1087). Numbers use `.num` (mono, tabular-nums, -0.01em). | `globals.css` |
| Editorial display voice, once per page | Bricolage Grotesque (`font-display`) via `PageTitle`, `DisplayType` and the landing page only. | `ARCHITECTURE.md`: "Do not introduce a fourth family" |
| Honest state | No ETA or progress bar without real data; unavailable features say what still works. | `job/live-cost.tsx`, `ui/unavailable-state.tsx`, `shell/inference-pill.tsx` |
| One focus treatment | `:focus-visible { outline: 2px solid var(--ring); outline-offset: 2px }` everywhere. | `globals.css` |
| Motion 150-250ms, reduced-motion respected | Global CSS clamps durations to 0.001ms under `prefers-reduced-motion`; components also use framer-motion `useReducedMotion`. Measured: `duration-150` x103, `ease-out-quint` x111. | `globals.css`, per component |
| Wide content scrolls in its own box | `.overflow-guard`; the page body never scrolls sideways. | `globals.css`, `permission-matrix.tsx` |

**Mood boards by evidence.** `shots/system-light.png` and `shots/system-dark.png` show the primitives; `shots/landing-hero-light.png` and `shots/landing-chapter-kanva.png` show the marketing voice (set on paper, black ink, clients' own colours as full-bleed "chapters"); `shots/login-dark.png` shows the split auth layout.

**Landing page voice.** The page is `.theme-light` regardless of app theme. Its only owned colours are ink and the demo clients' own grounds (Kanva Foods #C1440E on #F5EDE1, Auralite Jewels #EFEAE2 on #2B2925, Meridian Labs #2F6FEB on #F7F8FA). The footer is an inverted ink block. All imagery is product output regenerated by `npm run landing:assets`, never stock.

## Tokens

All tokens live in one file, `src/app/globals.css` (478 lines). Semantic CSS variables are defined in OKLCH, in `:root, .theme-light` (light) and `[data-theme='dark']` (dark override), then exposed to Tailwind utilities through `@theme inline` as `--color-*` and `--shadow-e1..e4`. Hex columns below are my sRGB conversions using the repo's own algorithm (`tests/unit/ui/token-contrast.test.ts`) and match the browser-computed values; treat them as approximate to +-1 per channel.

### Surfaces, lines, ink

| Token | Utility | Light (oklch) | Light hex | Dark (oklch) | Dark hex |
|---|---|---|---|---|---|
| `--canvas` | `bg-canvas` | `0.985 0.004 85` | #FBFAF7 | `0.168 0.007 62` | #110E0C |
| `--canvas-deep` | `bg-canvas-deep` | `0.965 0.006 85` | #F5F3EF | `0.138 0.007 62` | #0B0806 |
| `--surface` | `bg-surface` | `1 0 0` | #FFFFFF | `0.204 0.008 62` | #1A1613 |
| `--surface-2` | `bg-surface-2` | `0.975 0.005 85` | #F8F7F3 | `0.238 0.009 62` | #221E1A |
| `--surface-3` | `bg-surface-3` | `0.955 0.007 85` | #F2F0EB | `0.274 0.01 62` | #2B2622 |
| `--overlay` | `bg-overlay` | `0.22 0.012 60 / 0.42` | - | `0.08 0.008 62 / 0.7` | - |
| `--line` | `border-line` | `0.895 0.006 85` | #DEDCD8 | `0.305 0.01 62` | #332E2A |
| `--line-soft` | `border-line-soft` | `0.935 0.005 85` | - | `0.257 0.009 62` | - |
| `--line-strong` | `border-line-strong` | `0.8 0.008 85` | #C0BDB8 | `0.4 0.012 62` | #4D4641 |
| `--ink` | `text-ink` | `0.21 0.012 60` | #1D1713 | `0.965 0.006 80` | #F6F3EF |
| `--ink-2` | `text-ink-2` | `0.44 0.011 60` | #57514D | `0.775 0.01 75` | #BAB5AF |
| `--ink-3` | `text-ink-3` | `0.54 0.009 60` | #736E6A | `0.6 0.012 70` | #857F79 |
| `--ink-inverse` | `text-ink-inverse` | `0.99 0.003 85` | #FDFCF9 | `0.16 0.008 62` | #100D0A |
| `--muted` | `text-muted` | `0.55 0.006 60` | #74716E | `0.62 0.01 65` | #8B8580 |

Note the in-file comment on `--ink-3`: it was darkened from 0.6 to 0.54 in light because at 0.6 it measured 3.96:1 on `--surface` and 3.57:1 on `--canvas-deep`.

### Accent and status tones

Each tone has four variables: solid, `-wash` (tinted ground) and `-line` (hairline), plus for flare the `-hi`, `-lo`, `-ink` variants. Washes and lines are the same colour at reduced alpha.

| Tone | Role | Light solid (oklch / hex) | Light wash / line alpha | Dark solid (oklch / hex) | Dark wash / line alpha |
|---|---|---|---|---|---|
| `--flare` | brand, primary action | `0.57 0.168 52` / #C05200 | wash uses `0.66 0.168 52 / 0.10`, line `/ 0.30` | `0.775 0.157 62` / #FC9C39 | `/ 0.14`, `/ 0.34` |
| `--flare-hi` | hover | `0.63 0.168 52` / #D56500 | - | `0.835 0.14 66` / #FFB55D | - |
| `--flare-lo` | pressed | `0.5 0.155 50` / #A53F00 | - | `0.7 0.16 56` / #E78022 | - |
| `--flare-ink` | text on flare | `0.99 0.01 80` / #FFFBF4 | - | `0.17 0.03 60` / #190C03 | - |
| `--signal` | data, links | `0.55 0.105 210` / #008193 | `/ 0.10`, `/ 0.30` | `0.79 0.108 205` / #56CEDB | `/ 0.14`, `/ 0.32` |
| `--pass` | success | `0.56 0.135 152` / #1F8A4B | `/ 0.12`, `/ 0.32` | `0.79 0.155 155` / #58D78E | `/ 0.14`, `/ 0.32` |
| `--warn` | caution | `0.66 0.145 78` / #C28500 | `/ 0.14`, `/ 0.34` | `0.82 0.145 84` / #F0BB43 | `/ 0.15`, `/ 0.34` |
| `--fail` | error | `0.56 0.19 22` / #CC323E | `/ 0.11`, `/ 0.32` | `0.71 0.175 20` / #FB6D73 | `/ 0.15`, `/ 0.34` |
| `--info` | neutral information | `0.55 0.13 255` / #3772BB | `/ 0.10`, `/ 0.30` | `0.75 0.125 258` / #7BAFFC | `/ 0.14`, `/ 0.32` |
| `--muted` (tone) | de-emphasised | `0.55 0.006 60` | `/ 0.09`, `/ 0.24` | `0.62 0.01 65` | `/ 0.12`, `/ 0.26` |
| `--ring` | focus ring | `0.66 0.168 52 / 0.55` | - | `0.775 0.157 62 / 0.6` | - |

### Elevation

| Token | Utility | Light | Dark |
|---|---|---|---|
| `--shadow-1` | `shadow-e1` | `0 1px 2px oklch(0.25 0.02 60 / 0.06)` | `0 1px 2px oklch(0 0 0 / 0.4)` |
| `--shadow-2` | `shadow-e2` | `0 1px 2px .../0.05, 0 4px 12px -2px .../0.08` | `0 1px 2px black/0.4, 0 4px 14px -2px black/0.45` |
| `--shadow-3` | `shadow-e3` | `0 2px 4px .../0.05, 0 12px 32px -6px .../0.14` | `0 2px 6px black/0.4, 0 16px 40px -8px black/0.6` |
| `--shadow-4` | `shadow-e4` | `0 24px 64px -12px .../0.24` | `0 28px 72px -16px black/0.75` |
| `--grid-line` | `.bg-grid` lines (44px) | `oklch(0.21 0.012 60 / 0.045)` | `oklch(1 0 0 / 0.035)` |

Usage map: `shadow-e1` media plates, `shadow-e3` floating surfaces (popover, dropdown), `shadow-e4` modals (`overlay-styles.ts`).

### Typography

| Token | Value | Source |
|---|---|---|
| `--font-sans` | `var(--font-body), ui-sans-serif, system-ui, -apple-system, 'Segoe UI', sans-serif` | body font = Schibsted Grotesk (`next/font/google`, subsets latin + latin-ext, `display: swap`) |
| `--font-display` | `var(--font-display-face), var(--font-body), ...` | Bricolage Grotesque (latin, axes `opsz` + `wdth`) |
| `--font-mono` | `var(--font-mono-face), ui-monospace, 'SF Mono', 'JetBrains Mono', Menlo, monospace` | JetBrains Mono (latin) |
| `--text-2xs` | `0.6875rem` (11px), line-height `1rem` | custom size added to the Tailwind scale |
| `--text-xs--line-height` | `1.125rem` | override of the default |
| `PageTitle` | `font-display text-[1.75rem] leading-[1.1] tracking-[-0.01em]` | `src/components/shell/page-title.tsx` |
| Landing hero h1 | `max-w-[14ch]`, 3.25rem / 5.5rem / 7.5rem by breakpoint, `[font-stretch:85%]`, tracking -0.04em | `src/app/(marketing)/_sections/hero.tsx` |

The `-face` suffix on the next/font variables (`--font-display-face`, `--font-mono-face`) avoids a self-referential CSS variable. Measured usage: `text-2xs` x1087, `text-xs` x349, `text-sm` x89, `text-lg` x24, `text-xl` x22, `text-[13px]` x12; `font-medium` x323, `font-semibold` x216; `tracking-wide` x118; `leading-relaxed` x421.

### Radius (shifted scale)

`--radius-xs` 0.25rem, `-sm` 0.375rem, `-md` 0.5rem, `-lg` 0.75rem, `-xl` 1rem, `-2xl` 1.25rem, `-3xl` 1.75rem. These SHIFT the Tailwind defaults: `rounded-lg` = 12px, `rounded-xl` = 16px, `rounded-2xl` = 20px (default Tailwind is 8/12/16). A future app that adopts the primitives must adopt this scale too, or every control gets visibly tighter.

### Motion

| Token | Value |
|---|---|
| `--ease-out-quint` | `cubic-bezier(0.22, 1, 0.36, 1)` (the only app easing; landing uses `[0.16, 1, 0.3, 1]`) |
| `--animate-shimmer` | `shimmer 2.2s linear infinite` (skeleton) |
| `--animate-pulse-ring` | `pulse-ring 2s var(--ease-out-quint) infinite` |
| `--animate-rise` | `rise 0.32s var(--ease-out-quint) both` (8px translateY) |
| `--animate-fade` | `fade 0.2s var(--ease-out-quint) both` |
| `--animate-sweep` | `sweep 1.4s var(--ease-out-quint) infinite` (indeterminate progress) |
| Reduced motion | `animation-duration: 0.001ms !important; transition-duration: 0.001ms !important; scroll-behavior: auto` under `prefers-reduced-motion: reduce` |

Durations in use: 150ms (x103), 200ms (x10), 250ms (x5), 500ms (x5), 300ms (x2).

### Spacing, z-index, breakpoints, utilities

- Spacing is plain Tailwind scale. The `Stack`/`Row` primitives expose a named gap ladder (`src/components/ui/spacing.ts`): `none`, `2xs` gap-1, `xs` gap-1.5, `sm` gap-2, `md` gap-3, `lg` gap-4, `xl` gap-6, `2xl` gap-8.
- Breakpoints: Tailwind v4 defaults (no custom). Prefix use: `sm:` x156, `lg:` x197, `md:` x32, `xl:` x20, `2xl:` x7.
- z-index: `z-10` x14, `z-50` x4, `z-30` x3, `z-20` x3 (no token ladder).
- Page container widths vary: `max-w-[88rem]` (most), 90, 92 (settings), 96.
- Control heights: Button `xs` h-6, `sm` h-8, `md` h-9, `lg` h-11. Field `sm` h-8, `md` h-9, `lg` h-11. Top bar `h-14`. Sidebar 240px, rail 56px (`SIDEBAR_WIDTH`, `SIDEBAR_RAIL_WIDTH` in `src/stores/sidebar.ts`). Settings rail 14rem. Share surface touch targets `min-h-11` / `h-12` (44-48px).
- CSS utility classes in `globals.css`: `.num` / `[data-numeric]`, `.panel`, `.panel-inset`, `.hairline`, `.bg-grid`, `.skeleton`, `.divide-hairline`, `.stack-gap`, `.no-scrollbar`, `.overflow-guard`, plus themed scrollbar styling.
- Custom dark variant: `@custom-variant dark (&:where([data-theme='dark'], [data-theme='dark'] *))`. It is used once in the codebase because semantic tokens make `dark:` unnecessary.

### Contrast, measured (my script, same algorithm as the repo test)

| Pair | Ratio | Verdict |
|---|---|---|
| Light: `ink-3` on `surface` / `canvas-deep` | 5.07 / 4.58 (comment in file) | pass, tested |
| Light: `ink-3` on `surface-2` / `surface-3` | 4.72 / 4.45 | `surface-3` just fails 4.5 |
| Light: `flare` on `canvas` | 4.53 | pass |
| Light: solid `warn` with `ink-inverse` | 3.08 | FAIL for 11px text |
| Light: solid `pass` / `signal` / `flare` / `fail` / `info` / `muted` with `ink-inverse` | 4.25 / 4.45 / 4.59 / 4.99 / 4.74 / 4.72 | pass 4 of 6 (solid pass and signal narrowly fail) |
| Dark: `ink-3` on `surface-2` / `surface-3` | 4.19 / 3.77 | FAIL (used for input placeholders on `bg-surface-2`) |
| Dark: solid tones with `ink-inverse` | all above 5.3 | pass |
| `--line` on `surface` | 1.37 (light), 1.34 (dark) | below 3:1 non-text guideline (WCAG 1.4.11) for input borders |
| `--line-strong` on `surface` | 1.87 (light), 1.95 (dark) | below 3:1 |

`tests/unit/ui/token-contrast.test.ts` (6 tests) parses `globals.css`, converts OKLCH to sRGB and asserts AA 4.5:1 for listed ink/ground pairs in both themes, but only for `canvas`, `surface` and `canvas-deep` grounds, which is why the gaps above are not caught.

## Theming mechanism

1. **Source of truth**: CSS variables in `globals.css`. `:root, .theme-light` holds light; `[data-theme='dark']` overrides. `@theme inline` maps each variable to a Tailwind v4 colour or shadow utility, so `bg-surface` always resolves at paint time through the variable (themes switch without class churn).
2. **Provider**: `src/components/ui/theme-provider.tsx` wraps `next-themes` with `attribute="data-theme"`, `defaultTheme="dark"`, `enableSystem`, `disableTransitionOnChange`.
3. **Toggle**: `src/components/ui/theme-toggle.tsx` cycles light -> dark -> system and renders a placeholder until mounted to avoid a hydration mismatch. The sonner `Toaster` (`toaster.tsx`) reads `resolvedTheme`.
4. **Forced paper**: the `.theme-light` class re-asserts the light token set inside a dark app. Used by the landing page, the login page's aside panel and the "chapters". Because tokens are variables, nested forcing needs no extra code.
5. **Per-client accent**: the shell paints a 2px rule in the active brand's accent colour across the top (`workspace-shell.tsx`); `brand-mark.tsx` computes `accentInk` (black or white by relative luminance threshold 0.42) and `safeAccent` (fallback `#8A8A8A`). This is the only runtime-injected colour and it never touches the semantic tokens.
6. **Browser chrome**: `src/app/layout.tsx` sets viewport `themeColor` to hard-coded `#fbfaf8` (light) and `#171411` (dark). The dark value drifts from the real dark canvas (#110E0C) and is not generated from tokens.
7. **Dark mode is default** (`defaultTheme="dark"`) with system following enabled. The `dark:` Tailwind variant exists but is used once.
8. **To retheme for a new product**: change hue/chroma of `--flare*` and `--signal*` in both blocks, keep neutrals (or shift their hue consistently), rerun `token-contrast.test.ts`. Everything else follows because no component uses a literal colour.

## Component inventory

All paths under `src/components/ui/` (72 files, about 6,189 lines, barrel `index.ts`, 248 lines). The barrel comment states the architecture rule: nothing in `ui/` imports a `lib` module other than `lib/utils`, and `tests/unit/architecture.test.ts` rule 6 enforces it. "Generic" = could be lifted into another product as is.

| Component | File(s) | Key API / behaviour | Generality |
|---|---|---|---|
| Button | `button.tsx`, `button-variants.ts` | cva: variants primary/secondary/ghost/outline/danger/subtle; sizes xs/sm/md/lg; `block`; `loading` keeps the label and shows an inline spinner; `asChild`; `icon` / `iconRight` | generic |
| IconButton | `icon-button.tsx` | requires `aria-label` (type-enforced); sizes from `ICON_BUTTON_SIZE` | generic |
| Panel family | `panel.tsx` | Panel / PanelHeader / PanelTitle / PanelDescription / PanelContent / PanelFooter; variants default / inset / flush; `elevated` | generic |
| Stack, Row, Spacer | `stack.tsx`, `spacing.ts` | named gap, align, justify ladders | generic |
| Grid | `grid.tsx` | `columns` 1-6 or `minItemWidth` auto-fit | generic |
| Section | `section.tsx` | heading level prop, rule + header | generic |
| Toolbar, Separator, ScrollArea | `toolbar.tsx`, `separator.tsx` (with label), `scroll-area.tsx` | Radix wrappers | generic |
| SplitPane | `split-pane.tsx` | keyboard-operable `role=separator` | generic |
| Dialog | `dialog.tsx` | sizes sm/md/lg/xl; required `title` (`hideTitle` for visual hide); footer slot; uses `MODAL_SURFACE` | generic |
| AlertDialog | `alert-dialog.tsx` | `tone`, `confirmLabel`, `confirming` state; used for destructive actions | generic |
| Sheet | `sheet.tsx` | side right/left/bottom, size sm-xl; the mobile nav drawer | generic |
| Popover, HoverCard, Tooltip | `popover.tsx`, `hover-card.tsx`, `tooltip.tsx` | `FLOATING_SURFACE`; Tooltip is composed (no provider boilerplate) | generic |
| DropdownMenu | `dropdown-menu.tsx` | `destructive` item style; `MENU_ITEM`, `MENU_LABEL` | generic |
| Tabs | `tabs.tsx` | variants line / enclosed; icon, badge | generic |
| Accordion, Collapsible | `accordion.tsx`, `collapsible.tsx` | Radix wrappers | generic |
| ToggleGroup, SegmentedControl | `toggle-group.tsx`, `segmented-control.tsx` | single-select pill group | generic |
| Switch | `switch.tsx` | sizes md/sm | generic |
| Checkbox, CheckboxField | `checkbox.tsx` | label + hint wrapper | generic |
| RadioGroup, RadioCard | `radio-group.tsx` | card-style options | generic |
| Select | `select.tsx`, `select-option.ts` | composed Radix select; `searchable` delegates to Combobox | generic |
| Combobox | `combobox.tsx` | cmdk-based searchable list | generic |
| Input | `input.tsx`, `field-variants.ts` | icon, trailing, mono, invalid; sizes sm/md/lg | generic |
| Textarea | `textarea.tsx` | autogrow with `minRows` / `maxRows` | generic |
| NumberInput | `number-input.tsx` | steppers, suffix | generic |
| Slider | `slider.tsx` | mono value readout | generic |
| SearchInput | `search-input.tsx` | Esc clears, optional shortcut `Kbd` hint | generic |
| Field, Label | `field.tsx` | render-prop that wires `aria-describedby` for hint and error | generic |
| ColorSwatch, ColorInput | `color-swatch.tsx`, `color-input.tsx`, `color-contrast.ts` | live contrast readout against a ground | generic |
| FileDrop | `file-drop.tsx`, `file-validation.ts` | drag-drop plus keyboard path (WCAG 2.5.7); accept/size validation | generic |
| Badge, Chip | `badge.tsx`, `chip.tsx`, `badge-variants.ts` | tone x variant (solid/soft/outline) x size; dot; `onMedia` for overlay on imagery; Chip adds mono value, `onClick`, `onRemove` | generic |
| Stat | `stat.tsx` | label, value, delta with caller-decided tone, sizes, chart slot | generic |
| DataTable | `data-table.tsx`, `data-table-sort.ts` | tri-state sort with `aria-sort`, sticky header, dense, loading skeleton rows, REQUIRED `caption` (accessible name) and `empty`, keyboard-selectable rows (`onRowSelect`, `selectedKey`), `maxHeight`, no zebra | generic |
| DefinitionList / KeyValue | `definition-list.tsx` | semantic `dl` | generic |
| Meter | `meter.tsx` | `role=meter`, threshold marker, over-state | generic |
| Progress | `progress.tsx`, `progress-math.ts` | determinate and indeterminate (sweep) | generic |
| Sparkline | `sparkline.tsx`, `sparkline-path.ts` | pure-SVG, no chart lib, spoken summary | generic |
| Avatar, AvatarStack | `avatar.tsx`, `avatar-hue.ts` | FNV-1a seeded OKLCH hue from a string; initials; size sm clips initials (see Inconsistencies) | generic |
| Timeline | `timeline.tsx` | vertical event list | generic |
| CodeBlock | `code-block.tsx` | copy button, optional line numbers | generic |
| Kbd | `kbd.tsx` | keycap | generic |
| Skeleton | `skeleton.tsx` | rect / text / circle | generic |
| EmptyState | `empty-state.tsx` | REQUIRED headline; sizes sm/md/lg | generic |
| ErrorState | `error-state.tsx` | `role=alert`, optional `reference` (error digest) | generic |
| UnavailableState | `unavailable-state.tsx` | `role=status`, "Still available" list; replaces a spinner when a capability is off | generic |
| Callout | `callout.tsx` | `role=note`, or `alert` with `urgent`; tone | generic |
| Spinner, VisuallyHidden | `spinner.tsx`, `visually-hidden.tsx` | inline only | generic |
| Toaster | `toaster.tsx` | sonner restyled with tokens, `position="bottom-right"`, `gap=8` | generic |
| ThemeProvider, ThemeToggle | `theme-provider.tsx`, `theme-toggle.tsx` | see Theming mechanism | generic |
| Tone helpers | `tones.ts` | `TONES` = neutral, flare, signal, pass, warn, fail, info; class maps solid / wash / line / accent / dot | generic |
| Overlay styles | `overlay-styles.ts` | `OVERLAY_SCRIM`, `MODAL_SURFACE`, `FLOATING_SURFACE`, `MENU_ITEM`, `MENU_LABEL`, `CMDK_GROUP_HEADING`; media: `MEDIA_PLATE`, `MEDIA_CHIP`, `MEDIA_PLATE_PILL`, `MEDIA_GROUND`, `TILE_FRAME_RATIO` 0.8, `TILE_ASPECT_MIN` 0.5, `TILE_ASPECT_MAX` 2, `tileAspectRatio`, `tileFrameStyle` | generic (tile helpers are media-specific) |
| Shell: WorkspaceShell | `shell/workspace-shell.tsx` | accent rule + Sidebar + TopBar + `<main id="main" tabIndex=-1>` + mobile drawer + command palette; drawer closes on route change | generic with a brand concept |
| Shell: Sidebar | `shell/sidebar.tsx`, `stores/sidebar.ts` | 240px / 56px rail, persisted (zustand key `cd.shell.sidebar`, `hydrated` flag), grouped nav with counts (sr-only text), hidden below `md` | generic with brand block |
| Shell: TopBar | `shell/top-bar.tsx` | h-14, breadcrumb from nav config, Cmd-K trigger, mobile hamburger and search icon, InferencePill, ThemeToggle, UserMenu | generic |
| Shell: CommandPalette | `shell/command-palette.tsx` (402 lines), `stores/command-palette.ts` | cmdk, nav items from `nav-config.ts`, actions, entity search | medium (hardcoded domain badges) |
| Shell: nav config | `shell/nav-config.ts` | one source for sidebar, palette and breadcrumbs; `matchNavItem` longest-match | generic pattern |
| Shell: GlobalBar | `shell/global-bar.tsx` | chrome without brand accent for cross-brand pages | generic |
| Shell: Brand pieces | `brand-mark.tsx`, `brand-card.tsx`, `brand-switcher.tsx`, `cap-rail.tsx` | tenant switcher, accent mark, cost-cap meter | domain-flavoured |
| Shell: Wordmark | `shell/wordmark.tsx` | inline SVG `ApertureMark` + `Wordmark` | product-specific |
| Shell: PageTitle, DisplayType | `shell/page-title.tsx`, `display-type.tsx` | display-face h1 wrapper | generic |
| Shell: SkipLink | `shell/skip-link.tsx` | duplicated in `share/skip-link.tsx` | generic |
| Shell: InferencePill | `shell/inference-pill.tsx`, `inference-status.ts` | badge + popover that says what is on/off and what "Still available" | generic pattern |
| Overview widgets | `shell/overview/*` (attention-queue, in-flight, trend, changes + `collapse-changes.ts`, latest-work) | dashboard cards | domain |
| Review: GateChip | `review/gate-chip.tsx` | abbreviation + measured value + tone + tooltip with the threshold sentence; `GATE_ABBR` PAL, LOGO, TXT, CRFT, LIC, FMT, SAFE, LIM, CTR, PRNT, PROV, CNST, ISO, BDGT | pattern generic, content domain |
| Review: keyboard model | `review/keys.ts`, `shortcuts.tsx`, `grid-plan.ts`, `review-workspace.tsx` | j/k/h/l, arrows, Home/End, a, r, b, Enter/Space, `/`, `?`, Cmd-K; one tab stop for the grid; `ownsActivation()` stops double activation on focused buttons/links; `ShortcutSheet` and sticky `ShortcutBar`; density solo/strip/compare/contact by count | pattern generic |
| Review dialogs | `review/reject-dialog.tsx`, `approve-dialog.tsx` | radiogroup reason taxonomy with filter, reason code before note | domain |
| Cost charts | `cost/stacked-bar.tsx`, `trend-chart.tsx`, `cap-meter.tsx`, `period-picker.tsx`, `ledger-table.tsx`, `cost-skeletons.tsx` | div-based stacked bar with spoken summary and hatched provisional segment; inline-SVG trend chart with dashed baseline, null gaps and a visually hidden data table | chart pieces generic-ish |
| Craft previews | `craft/look-plate.tsx`, `move-strip.tsx`, `param-table.tsx`, `model-support.tsx`, `filter-rail.tsx`, `craft-card.tsx` | SVG/CSS preview derived from typed params (shared grain filter `cd-craft-grain`); 6-frame contact sheet that plays on hover and is static under reduced motion | domain |
| Brand-profile editor | `dna/palette-board.tsx`, `provenance.tsx`, `editor-controls.tsx`, `section-rail.tsx`, `diff-view.tsx`, `typefaces.tsx`, `logo-rules.tsx`, `completeness.tsx` | swatch + delta-E tolerance + contrast; provenance badges entered/confirmed/inferred; `StringListField`, `Repeatable`; scroll-tracking section rail | mixed |
| Knowledge surfaces | `knowledge/*` (28 files) | `safe-area-diagram` (SVG in record pixel space), `decay-curve`, `firewall-notice`, `motion-list` (200ms, 8px, 28ms stagger capped at the first dozen, plain render under reduced motion) | domain |
| Job surfaces | `job/live-cost.tsx`, `candidate-grid.tsx`, `shot-list.tsx`, `attempt-timeline.tsx` | no fake ETA; keyboard reorder buttons instead of drag | domain |
| Plan | `plan/inline-field.tsx`, `deliverable-card.tsx` | popover editor with an "edited" mark | domain |
| Settings | `settings/member-table.tsx`, `permission-matrix.tsx`, `credential-shelf.tsx`, `step-up.tsx`, `custody-model.tsx`, `settings-rail.tsx` | permission matrix generated from the RBAC module; password step-up form | domain |
| Ops | `ops/kill-switches.tsx`, `provider-health.tsx`, `audit-table.tsx`, `alert-list.tsx` | Switch rows + AlertDialog; rates shown beside denominators; read-only audit with expandable diff; alert list with dedupe key shown | domain |
| Asset, cast | `asset/*`, `cast/media-tile.tsx` | media tile falls back to dominant colours | domain |
| Share | `share/share-surface.tsx`, `share-unavailable.tsx`, `skip-link.tsx` | external reviewer, mobile-first, 44px targets, `aria-live` decision count, `max-w-3xl` | domain-flavoured template |
| Marketing | `marketing/shutter-image.tsx` | clip-path reveal 0.9s `cubic-bezier(0.16,1,0.3,1)`; default state visible; skipped under reduced motion | generic |

## Layouts and page templates

| Template | Files | Notes |
|---|---|---|
| App shell | `src/components/shell/workspace-shell.tsx`, `sidebar.tsx`, `top-bar.tsx`; consumed by `src/app/b/[brandSlug]/layout.tsx` | Per-brand workspace. The layout resolves the slug against the actor's membership and renders `not-found` otherwise. Top 2px client-accent rule, 240px sidebar (56px rail), h-14 top bar, `<main id="main" tabIndex={-1}>`. Below `md` the sidebar disappears and a left Sheet drawer opens from a hamburger (no bottom nav). |
| Cross-brand shell | `src/app/(app)/layout.tsx`, `shell/global-bar.tsx` | GlobalBar without a brand accent, plus the palette. Used for `brands` picker and global pages. |
| Brand picker with first-run onboarding | `src/app/(app)/brands/page.tsx` | Grid of `BrandCard`s; first run shows a 4-step onboarding grid. |
| Settings layout | `src/app/settings/layout.tsx`, `settings/settings-rail.tsx`, `settings-header.tsx` | GlobalBar + sticky 14rem `SettingsRail` + content, `max-w-[92rem]`. |
| Overview dashboard | `src/app/b/[brandSlug]/page.tsx`, `shell/overview/*` | Attention queue, in-flight jobs, trend, "what changed" (collapsed by `collapse-changes.ts`), latest work. A warn Callout shows when a brand has no profile; cap callouts show spend state. |
| Auth split layout | `src/app/login/page.tsx`, `login-form.tsx` | Form on one side; an aside forced to `.theme-light` shows real product frames. Single generic error string (no account enumeration). A dev-only demo-credentials hint prints the demo email, not a password. |
| Not found / error | `src/app/not-found.tsx`, `src/app/error.tsx`, `src/app/b/[brandSlug]/error.tsx` | `EmptyState`-based; error pages show the Next error digest as a reference. 7 `not-found.tsx` and 5 `error.tsx` in the route tree. |
| Loading | 27 `loading.tsx` plus per-surface `*-skeletons.tsx` (cost, craft, ops, settings) | Skeleton shape matches the surface. No shared page-skeleton primitive. |
| External share | `src/app/share/layout.tsx`, `src/components/share/*` | No shell, `noindex`, own skip link, mobile-first. The not-found copy is the same whether a link is wrong or not permitted (anti-oracle). |
| Landing | `src/app/(marketing)/page.tsx` + `_sections/*` | Hero, three client "chapters", gallery, scroll-pinned gate sequence, prompt-to-controls, product bento (4 screenshots), moves (video), refusals, inverted footer. |
| Review workspace | `src/app/b/[brandSlug]/review/page.tsx`, `review/bakeoff/[groupId]/page.tsx` + `components/review/*` | Candidate grid with density modes and a side panel; the keyboard model is the template. |

Route counts: 42 `page.tsx`, 27 `loading.tsx`, 5 `error.tsx`, 7 `not-found.tsx`. Responsive behaviour is mostly desktop-first with `lg:` as the real breakpoint (x197) and `sm:` for density (x156); tables scroll inside `.overflow-guard` rather than reflow.

## UX patterns

**Navigation**
- One nav config drives sidebar, palette and breadcrumbs (`shell/nav-config.ts`: `OVERVIEW_ITEM`, `NAV_GROUPS` Produce / Brand / Operate, `GLOBAL_NAV`, `matchNavItem` longest-match). Labels are plain English while route segments stay internal.
- Cmd-K palette (cmdk) is the primary jump mechanism; `/` focuses search; `?` opens the shortcut sheet.
- Sidebar collapse state persists in `localStorage` through zustand with a `hydrated` flag to stop a flash.

**Keyboard-first review.** `j/k/h/l` and arrows move, `Home/End` jump, `a` approve, `r` reject, `b` comparison, Enter/Space open the panel. The grid keeps a single tab stop (roving focus). `ownsActivation()` in `review/keys.ts` prevents a keypress that a focused button or link already handles from firing twice. Tested: `tests/unit/review/keys.test.ts` (5), `grid-plan.test.ts` (24).

**Destructive and sensitive actions**
- `AlertDialog` that names the measured consequence ("this will stop N jobs", not "Are you sure?").
- `StepUpForm` re-authenticates with the password for dangerous operations.
- Kill-switch confirm names what stops and what keeps working.
- Reject requires a taxonomy reason code before the free-text note.
- Acknowledging an alert says plainly that it changes nothing about the condition.

**Honest state**
- No ETA or progress bar without real data (`job/live-cost.tsx`).
- `UnavailableState` instead of a spinner when a module is switched off, listing what still works.
- Measured value on chips ("PAL dE 11.4") with a tooltip sentence for the threshold.
- Month with no spend shows a sentence naming the month, not an empty bar (`shell/cap-readout.ts`, 8 tests).
- Not-found is identical for "no such" and "not permitted".

**Feedback**
- Toast for transient confirmations only; Callout or ErrorState for anything that matters.
- Skeletons for loading, designed empty states, `role=alert` for errors, `role=status` for unavailable.
- Buttons with `loading` keep their label so layout does not jump.

**Accessibility**
- WCAG 2.2 AA is the stated target (PRD section 7.3, referenced in comments). Required accessible names are type-enforced: `IconButton` needs `aria-label`, `DialogContent` needs `title`.
- `Meter`, `Sparkline`, `StackedBar` are `role=img` or `role=meter` with spoken summaries; `TrendChart` adds a visually hidden table.
- `Field` render-prop wires `aria-describedby`. `SplitPane` is a keyboard-operable `role=separator`. `FileDrop` has a keyboard path. Tooltips sit on focusable triggers. Skip links in the shell and share layouts.
- Gaps: no automated axe run, no React component tests, contrast gaps listed under Tokens.

**Data density.** 11px body text, hairline dividers instead of zebra, tabular mono for numbers, sticky table headers, rates always shown next to denominators.

**Motion.** 150-250ms, one easing curve, reduced motion honoured globally and per component. Staggers are capped (`knowledge/motion-list`: 28ms, first dozen only). Landing scroll sequences (`gate-sequence.tsx`, framer-motion) have a reduced-motion fallback.

## Content and copy

- **Tone**: plain, specific, instrument-like. Sentences state what is measured and what happens next. No exclamation marks, no "oops".
- **Vocabulary registry** (`src/lib/vocabulary.ts`, 157 lines): a `Term` registry with `one`, `many`, `lower`, `lowerMany`, `gloss` per term. It maps internal names to plain English: DNA to "Brand profile", Look to "Style", Move to "Camera move", Recipe to "Preset", Craft to "Style library", Cast to "Subject", Canon to "Platform spec", Practice to "Playbook", Signals to "Trend", Knowledge to "Reference", gate to "Check", candidate to "Option", pre-flight to "Cost check", bake-off to "Comparison".
- **Enforcement**: `RETIRED_TERMS` plus `tests/unit/architecture.test.ts` ("keeps the retired vocabulary out of anything a person reads", and "names a replacement for every word it retires"). The check only matches lines that are pure text or named-string props, so single-line `<Link>Client DNA</Link>` slips through (see Inconsistencies).
- **Other copy guards in the same test file**: no copyright-ownership claims, no raw volume as a success metric, no requirement IDs shown to readers, no refused surfaces.
- **Labels files**: every surface has a `labels.ts` mapping enums to label and tone (`review/labels.ts` `GATE_STATUS_TONE`, `ops/labels.ts`, `cost/labels.ts`, `job/labels.ts`, `asset/labels.ts`, `cast/labels.ts`). This is the pattern to copy: enum values never reach the screen directly.
- **Empty states** explain consequence: a brand without a profile says output will be generic.
- **Landing claims** may state only counts derived from the registry (`tests/unit/marketing/landing-claims.test.ts`, 16 tests).
- **Metadata**: title template `%s · Creative Director`; `<html lang="en">`.
- Reusable idea: ship the vocabulary map as data and lint for retired words, so renames never leave stale labels.

## Localisation

- **UI language**: English only. `<html lang="en">` is fixed. No i18n library, no message catalogues, no RTL handling.
- **Formats**: `en-IN` hard-coded in `src/lib/utils.ts` (188 lines): `formatMoney` (INR default, lakh grouping, `precise` option drops decimals above 100), `formatMoneyExact`, `formatCompactMoney`, `formatNumber`, `formatPercent`, `formatDuration`, `formatRelative` (`Intl.RelativeTimeFormat('en')`), `formatDate` (`day numeric, month short, year numeric`), plus `cn`, `initials`, `titleCase`, `slugify`, `clamp`, `pluralise`, `stableStringify`, `groupBy`, `sum`, `mean`, `unique`, `truncate`. No tests cover these.
- **Month names**: `cap-readout.ts` has an English `MONTH_NAMES` array rather than `Intl`.
- **Indic scripts**: supported for generated assets, not UI chrome. `src/lib/typography` (script detection, shaping, OCR round trip with `eng.traineddata` and `hin.traineddata`, Noto fonts installed by `railpack.json`) is the platform-lens module that handles Devanagari in outputs. The UI has no Devanagari font.
- **Inconsistent locales in call sites**: several components call `toLocale*` without a locale; one place formats dates as en-GB (registry) and another en-US (ledger period).
- **To localise a future app built on this**: wrap formatters in a `locale/currency` config (currently implicit), add a message catalogue, load a Devanagari-capable UI font, add logical-property audit for RTL.

## Inconsistencies

Ordered by consequence for a design-system extraction. File references are real paths.

1. **Vocabulary retirement is incomplete.** User-visible "Client DNA" / "DNA" still appears in `src/components/review/review-workspace.tsx` (line 414), `shell/brand-switcher.tsx` (72), `shell/brand-card.tsx` (156), `dna/publish-dialog.tsx` (225), `src/app/(marketing)/_sections/hero.tsx` (71), `src/app/login/page.tsx`, `src/app/b/[brandSlug]/cast/page.tsx` (134), `src/app/b/[brandSlug]/page.tsx` (137) and the `dna/*` pages. The command palette hard-codes "Look"/"Move" badges, "Craft and actions", "New bake-off". `tests/e2e/surfaces.spec.ts` still expects a "client dna" link. The lint misses single-line JSX.
2. **Find-and-replace copy bugs.** "no the published brand profile" in `src/app/(app)/brands/page.tsx:139` and `src/app/b/[brandSlug]/briefs/new/page.tsx:76`; "No the published brand profile" in `src/app/b/[brandSlug]/page.tsx`; "the demo tenant's the published brand profile" in `src/app/(marketing)/_sections/chapters.tsx:15`.
3. **Contrast holes**: solid `warn` badge with `ink-inverse` is 3.08:1 in light (visibly pale in `shots/system-light.png`); dark `ink-3` on `surface-2` / `surface-3` is 4.19 / 3.77 (input placeholders); `--line` is about 1.35:1 against surfaces, below the 3:1 non-text guideline for input borders. The `toneSolidClass` doc says tone lives in wash + hairline + dot, yet solid badges colour the ground.
4. **PageTitle adoption**: created to unify h1s but used 7 times while about 21 pages keep inline `text-lg/xl font-semibold` h1s. Page container widths vary: 88 / 90 / 92 / 96rem.
5. **Eyebrow label has no primitive**: the string `text-2xs font-medium tracking-wide text-ink-3 uppercase` is repeated inline 91 times.
6. **Radius rule breached**: `rounded-md` x24, `rounded` x11, `rounded-none` x11, `rounded-sm` x10 despite "Nothing else".
7. **Stale comments**: `PageTitle` says "The serif is already loaded" but the display face is Bricolage Grotesque, a grotesque. `ui/index.ts` says "Nine surfaces".
8. **Theme-color drift**: viewport `themeColor` hard-coded (`#fbfaf8`, `#171411`); dark value is not the real canvas (#110E0C). With `defaultTheme="dark"` plus `prefers-color-scheme` media in the meta, a light-OS user sees a mismatched browser chrome.
9. **Token naming drift**: tokens are `--shadow-1..4` but utilities are `shadow-e1..e4`; `--ease-out-quint` token vs landing's separate `[0.16,1,0.3,1]` curve; two easing curves in total.
10. **Duplicated pieces**: two skip-links (`shell/skip-link.tsx`, `share/skip-link.tsx`); per-surface skeleton files with no shared page-skeleton primitive.
11. **Density and responsiveness**: 11px as body size with no density control; no bottom nav on mobile; no responsive table pattern (tables scroll).
12. **Hero fold**: at 1440x900 the print starts near y=414 and is cut by the fold, contradicting the code comment that it is held to viewport height (`shots/landing-hero-light.png`).
13. **Small visual defects seen in renders**: `AvatarStack` initials clip at size `sm`; the 404 page has a large gap between the "404" label and its card; the login caption prose is set in mono (`.num`) which reads dense.
14. **Testing gaps**: no React component tests (jsdom is installed but unused), no axe testing despite the WCAG 2.2 AA claim, no tests for `utils.ts` formatters. The only automated a11y measure is token contrast.
15. **Config hygiene**: `next.config.ts` has `eslint.ignoreDuringBuilds: true` and `images.remotePatterns` hostname `**` over https.
16. **Locale handling**: fixed `en`, en-IN, INR; stray `toLocale*` calls without locale (see Localisation).
17. **Brand-specific hard-codes in marketing**: Kanva, Auralite, Meridian colours and copy and the registry-derived frames are baked into the landing sections.

## Module inventory

Scoring: reuse 1-5 (usefulness in a different future app), maturity 1-5 (tests + production evidence + documented lessons), coupling to this repo's domain, effort to extract and generalise (S = hours, M = a day, L = several days). Module ids are the ids in `experience.json`.

| id | category | paths | reuse | maturity | coupling | effort |
|---|---|---|---|---|---|---|
| oklch-token-system | design-tokens-theme | `src/app/globals.css` | 5 | 4 | low | S |
| theme-switching | design-tokens-theme | `src/components/ui/theme-provider.tsx`, `theme-toggle.tsx`, `toaster.tsx`, `src/app/layout.tsx` | 5 | 4 | low | S |
| type-voices-and-scale | design-tokens-theme | `src/app/layout.tsx`, `src/app/globals.css` | 4 | 3 | low | S |
| tone-and-variant-system | design-tokens-theme | `src/components/ui/tones.ts`, `badge-variants.ts`, `button-variants.ts`, `field-variants.ts`, `spacing.ts`, `tests/unit/ui/variants.test.ts` | 5 | 4 | low | S |
| overlay-and-media-surface-styles | design-tokens-theme | `src/components/ui/overlay-styles.ts`, `tests/unit/ui/overlay-styles.test.ts` | 4 | 4 | low | S |
| contrast-guardrails | design-tokens-theme | `src/components/ui/color-contrast.ts`, `tests/unit/ui/token-contrast.test.ts`, `color-contrast.test.ts` | 4 | 4 | low | S |
| brand-accent-theming | design-tokens-theme | `src/components/shell/brand-mark.tsx`, `workspace-shell.tsx`, `ui/avatar-hue.ts` | 3 | 3 | medium | S |
| colour-science-lib | design-tokens-theme | `src/lib/colour/*`, `tests/unit/gates/ciede2000.test.ts`, `colour.test.ts` | 4 | 4 | low | S |
| button-and-icon-button | ui-component | `src/components/ui/button.tsx`, `icon-button.tsx`, `button-variants.ts` | 5 | 4 | low | S |
| layout-primitives | ui-component | `src/components/ui/panel.tsx`, `stack.tsx`, `grid.tsx`, `section.tsx`, `toolbar.tsx`, `separator.tsx`, `scroll-area.tsx`, `split-pane.tsx` | 5 | 4 | low | S |
| overlay-kit | ui-component | `src/components/ui/dialog.tsx`, `alert-dialog.tsx`, `sheet.tsx`, `popover.tsx`, `hover-card.tsx`, `tooltip.tsx`, `dropdown-menu.tsx` | 5 | 4 | low | M |
| feedback-states | ui-component | `src/components/ui/empty-state.tsx`, `error-state.tsx`, `unavailable-state.tsx`, `callout.tsx`, `skeleton.tsx`, `spinner.tsx`, `visually-hidden.tsx` | 5 | 4 | low | S |
| status-and-display-atoms | ui-component | `src/components/ui/badge.tsx`, `chip.tsx`, `stat.tsx`, `meter.tsx`, `progress.tsx`, `avatar.tsx`, `timeline.tsx`, `definition-list.tsx`, `code-block.tsx`, `kbd.tsx`, `color-swatch.tsx` | 5 | 4 | low | M |
| data-table | ui-component | `src/components/ui/data-table.tsx`, `data-table-sort.ts`, `tests/unit/ui/data-table-sort.test.ts` | 5 | 4 | low | S |
| disclosure-and-tabs | ui-component | `src/components/ui/tabs.tsx`, `accordion.tsx`, `collapsible.tsx` | 4 | 3 | low | S |
| file-drop | ui-component | `src/components/ui/file-drop.tsx`, `file-validation.ts`, `tests/unit/ui/file-validation.test.ts` | 4 | 4 | low | S |
| keyboard-grid-navigation | ui-component | `src/components/review/keys.ts`, `shortcuts.tsx`, `grid-plan.ts`, `tests/unit/review/keys.test.ts`, `grid-plan.test.ts` | 4 | 4 | medium | M |
| honest-status-patterns | ui-component | `src/components/job/live-cost.tsx`, `shell/inference-pill.tsx`, `inference-status.ts`, `cap-readout.ts`, `tests/unit/shell/cap-readout.test.ts` | 4 | 3 | medium | S |
| form-controls-kit | forms-validation | `src/components/ui/field.tsx`, `input.tsx`, `textarea.tsx`, `number-input.tsx`, `slider.tsx`, `switch.tsx`, `checkbox.tsx`, `radio-group.tsx`, `select.tsx`, `select-option.ts`, `combobox.tsx`, `search-input.tsx`, `segmented-control.tsx`, `toggle-group.tsx`, `color-input.tsx` | 5 | 4 | low | M |
| editor-form-patterns | forms-validation | `src/components/dna/editor-controls.tsx`, `section-rail.tsx`, `list-diff.ts`, `src/components/plan/inline-field.tsx`, `tests/unit/ui/list-diff.test.ts` | 4 | 3 | medium | M |
| destructive-and-step-up-patterns | forms-validation | `src/components/ui/alert-dialog.tsx`, `settings/step-up.tsx`, `ops/kill-switches.tsx`, `ops/brand-deletion.tsx` | 4 | 4 | medium | M |
| reason-code-decision-dialogs | forms-validation | `src/components/review/reject-dialog.tsx`, `approve-dialog.tsx`, `preflight/approve-dialog.tsx` | 3 | 3 | high | S |
| dependency-free-charts | analytics-reporting | `src/components/ui/sparkline.tsx`, `sparkline-path.ts`, `cost/stacked-bar.tsx`, `trend-chart.tsx`, `cap-meter.tsx`, `ui/meter.tsx`, `ui/stat.tsx`, `tests/unit/ui/sparkline-path.test.ts` | 4 | 4 | medium | M |
| workspace-shell | app-shell-desktop-mobile | `src/components/shell/workspace-shell.tsx`, `sidebar.tsx`, `top-bar.tsx`, `global-bar.tsx`, `user-menu.tsx`, `skip-link.tsx`, `src/stores/sidebar.ts` | 5 | 4 | medium | M |
| command-palette-nav-config | app-shell-desktop-mobile | `src/components/shell/command-palette.tsx`, `nav-config.ts`, `src/stores/command-palette.ts`, `ui/combobox.tsx` | 5 | 3 | medium | M |
| route-state-templates | layout-page-template | `src/app/not-found.tsx`, `src/app/error.tsx`, `src/app/b/[brandSlug]/error.tsx`, `src/components/shell/brand-not-found.tsx`, `src/components/*/*-skeletons.tsx`, the `loading.tsx` files | 5 | 4 | low | S |
| auth-split-login-template | layout-page-template | `src/app/login/page.tsx`, `src/app/login/login-form.tsx` | 4 | 3 | medium | S |
| settings-layout-rail | layout-page-template | `src/app/settings/layout.tsx`, `src/components/settings/settings-rail.tsx`, `settings-header.tsx`, `permission-notice.tsx` | 4 | 4 | medium | S |
| dashboard-overview-template | layout-page-template | `src/app/b/[brandSlug]/page.tsx`, `src/components/shell/overview/*`, `tests/unit/shell/collapse-changes.test.ts` | 3 | 3 | high | M |
| external-share-surface | layout-page-template | `src/app/share/layout.tsx`, `src/components/share/*` | 3 | 3 | medium | M |
| page-title-display-type | layout-page-template | `src/components/shell/page-title.tsx`, `display-type.tsx` | 4 | 2 | low | S |
| landing-page-sections | content-seo-marketing | `src/app/(marketing)/page.tsx`, `src/app/(marketing)/_sections/*`, `_data/*` | 3 | 3 | high | L |
| landing-motion-patterns | content-seo-marketing | `src/components/marketing/shutter-image.tsx`, `src/app/(marketing)/_sections/gate-sequence.tsx`, `prompt-to-controls.tsx`, `moves.tsx`, `refusals.tsx` | 3 | 3 | medium | M |
| landing-claims-and-assets | content-seo-marketing | `tests/unit/marketing/landing-claims.test.ts`, `scripts/landing-assets.mts`, `scripts/contact-sheet.mts`, `public/landing/*` | 3 | 3 | high | M |
| vocabulary-registry-copy-governance | content-seo-marketing | `src/lib/vocabulary.ts`, `tests/unit/architecture.test.ts` | 4 | 3 | low | S |
| permission-matrix-and-member-ui | admin-console | `src/components/settings/permission-matrix.tsx`, `member-table.tsx`, `credential-shelf.tsx` | 3 | 4 | high | M |
| ops-console-surfaces | admin-console | `src/components/ops/*`, `src/app/settings/operations/page.tsx`, `src/app/settings/audit/page.tsx` | 3 | 3 | high | M |
| review-workspace-surface | domain-vertical | `src/components/review/*`, `src/components/job/*`, `src/app/b/[brandSlug]/review/*`, `src/app/b/[brandSlug]/jobs/*` | 2 | 3 | high | L |
| brand-profile-editor-surface | domain-vertical | `src/components/dna/*`, `src/app/b/[brandSlug]/dna/*` | 2 | 3 | high | L |
| style-library-surface | domain-vertical | `src/components/craft/*`, `src/app/craft/*` | 2 | 3 | high | L |
| knowledge-surfaces | domain-vertical | `src/components/knowledge/*`, `src/app/knowledge/*` | 2 | 3 | high | L |
| cost-and-ledger-surfaces | domain-vertical | `src/components/cost/*`, `src/components/preflight/*`, `src/components/plan/*` | 2 | 3 | high | M |
| asset-and-cast-surfaces | domain-vertical | `src/components/asset/*`, `src/components/cast/*` | 2 | 3 | high | M |
| locale-formatters | other | `src/lib/utils.ts` | 5 | 3 | low | S |
| ui-architecture-contract | dev-process-agents | `docs/ARCHITECTURE.md` (section "The design system"), `src/components/ui/index.ts`, `tests/unit/architecture.test.ts` (rule 6, retired vocabulary) | 5 | 4 | low | S |

## Module notes

Notes are grouped by module id. "Parameterize" says what must change to make it generic; "Lessons" are traps the repo already hit.

**oklch-token-system.** Lift `globals.css` lines 1-260 (fonts, radius, motion, `:root`, dark override, `@theme inline`) as a template. Everything is variables, so a new product changes only hue/chroma of `--flare*` and `--signal*`. Parameterize: rename `flare` / `signal` to neutral names (`accent`, `data`) and make shadow tokens and utilities use the same name. Keep both themes; add the `themeColor` generator. Lesson: tertiary ink needs a measured contrast number and a comment, as the in-file note on `--ink-3` shows.

**theme-switching.** Three small files plus the font and provider mount in `layout.tsx`. `disableTransitionOnChange` avoids flash. The placeholder-until-mounted toggle is the hydration-safe pattern. Parameterize: default theme and the data attribute.

**type-voices-and-scale.** Three families through `next/font/google` with `-face` variables. Parameterize: font choices; keep the "one display voice, one UI voice, one mono voice" rule. Add a Devanagari UI font if Hindi UI is needed.

**tone-and-variant-system.** `tones.ts` is the single mapping from a tone name to solid/wash/line/accent/dot classes; badge and chip variants are generated from it. Add a new tone in one place. Lesson: the solid-warn variant breaks the file's own contrast rule; fix by using `warn-ink` or restricting `solid` to tones with contrast above 4.5.

**overlay-and-media-surface-styles.** Pure class-string constants with 24 tests. The media helpers (`TILE_FRAME_RATIO` 0.8, `tileAspectRatio`, `tileFrameStyle`) assume image tiles; split them into a media module if the next app has no imagery.

**contrast-guardrails.** `color-contrast.ts` is WCAG maths (normaliseHex, hexToRgb, relativeLuminance, contrastRatio, contrastGrade, readContrast, formatRatio) with 9 tests. `token-contrast.test.ts` parses the CSS and asserts pairs. Extend its ground list to `surface-2` / `surface-3` and add a 3:1 check for `--line-strong` to close the gaps in Inconsistencies item 3.

**brand-accent-theming.** Multi-tenant accent: hex from data, `accentInk` by luminance 0.42, `safeAccent` fallback. Useful for any agency or white-label app. Requires a per-tenant `accentHex` field.

**colour-science-lib.** `src/lib/colour` has conversions, CIEDE2000 (header says validated against published reference data; 2 test files cover it), WCAG contrast, k-means extraction. Header comment: "Nothing here knows what a brand is." Reusable for palette extraction and brand-compliance checks. Owned by the platform lens; listed here because palette UIs call it.

**button-and-icon-button.** Copy `button-variants.ts` first. `loading` keeps the label; `IconButton` makes `aria-label` required by type. Parameterize: variant names if the next app has a different primary colour policy.

**layout-primitives.** Panel family, Stack/Row/Spacer, Grid with `minItemWidth`, Section, Toolbar, SplitPane. Replace ad hoc flex divs. Gap and align ladders live in `spacing.ts`.

**overlay-kit.** Radix wrappers with required `title` on Dialog, `tone` on AlertDialog, Sheet sides for mobile drawer, composed Tooltip. All consume `overlay-styles.ts`.

**feedback-states.** The set that gives the system its character. EmptyState requires a headline, ErrorState has a `reference` for support, UnavailableState lists "Still available". Callout picks `note` or `alert` role by `urgent`.

**status-and-display-atoms.** Badge/Chip tone x variant matrix, Stat with caller-decided delta tone (the component does not guess whether up is good), Meter with threshold marker, Avatar with seeded hue. AvatarStack clips at size `sm`; fix when lifting.

**data-table.** Generic dense table with tri-state sort (`aria-sort`), sticky header, loading rows, required `caption` and `empty`, keyboard-selectable rows. Not virtualised; add windowing for more than a few thousand rows. Sort logic is pure and tested (13 tests).

**disclosure-and-tabs.** Thin Radix wrappers. Tabs `line` and `enclosed` variants with icon and badge slots.

**file-drop.** Drag-drop plus keyboard path, validation by accept list and size (10 tests). Zero upload logic; pair with a storage module.

**keyboard-grid-navigation.** `keys.ts` (key to intent mapping), `grid-plan.ts` (density chosen by item count: solo, strip, compare, contact; 24 tests), `shortcuts.tsx` (`ShortcutSheet`, `ShortcutBar`). Parameterize: item type, key map. Lesson: `ownsActivation()` exists because a focused button received both its native click and the grid's handler.

**honest-status-patterns.** `live-cost` (no ETA without data), `InferencePill` (what is off, what still works), `cap-readout` (empty month shows a sentence). Parameterize: replace "inference" and "cap" nouns.

**form-controls-kit.** The same field chrome across all inputs (`field-variants.ts`), `Field` as a render-prop that hands back ids and describedby. Select with `searchable` swaps to Combobox. Missing: date picker, multi-select tag input, form-library binding (zod is present but no react-hook-form).

**editor-form-patterns.** `StringListField` and `Repeatable` for list data, `InlineField` for edit-in-place with an "edited" mark, `SectionRail` that tracks scroll, `list-diff.ts` (8 tests). Medium coupling because some pieces import brand-profile types.

**destructive-and-step-up-patterns.** Compose `AlertDialog` with a consequence sentence; `StepUpForm` for password re-auth. Needs an auth module behind it.

**reason-code-decision-dialogs.** Taxonomy picker with filter, reason code before note. High coupling to the review domain; the pattern is the value.

**dependency-free-charts.** Sparkline, StackedBar (div-based, hatched provisional segment), TrendChart (SVG, dashed baseline, null gaps, hidden data table), Meter and Stat. No chart library. `buildSparkline` is pure and tested (8). Not interactive (no tooltip crosshair). Parameterize: input shapes in `cost/*` charts (they take cost rows).

**workspace-shell.** The skeleton for any multi-tenant admin app: accent rule, sidebar with rail, top bar, mobile drawer, skip link, palette mount. Parameterize: brand switcher, cap rail, nav items. Lesson: closing the drawer on route change prevents a stuck overlay.

**command-palette-nav-config.** One nav config feeds three consumers. `command-palette.tsx` is 402 lines and mixes generic navigation with domain actions ("New bake-off", "Look"/"Move" badges); split before reuse.

**route-state-templates.** Not-found, error (digest reference), skeleton-per-surface. Copy the shape; the copy text needs replacing.

**auth-split-login-template.** Split layout with a product-imagery aside; one generic error message; dev-only hint. Parameterize: aside content, copy.

**settings-layout-rail.** GlobalBar plus sticky rail plus `SettingsHeader`. Pair with `permission-matrix-and-member-ui`.

**dashboard-overview-template.** Attention queue, in-flight, trend, collapsed changes. Strong pattern (what needs me, what is running, what changed), high domain coupling in data shapes.

**external-share-surface.** No-shell page for outsiders: own skip link, 44px targets, `aria-live` decision count, anti-oracle not-found. Parameterize: item types and actions.

**page-title-display-type.** Small, but adoption is partial; make it the only way to render an h1 (add a lint rule) when lifting.

**landing-page-sections.** Hero, chapters, gallery, bento, refusals, footer. Content is hard-coded demo-client data. Parameterize: section data from props or a content file.

**landing-motion-patterns.** `ShutterImage` reveal, scroll-pinned sequence with SVG overlays, words fade on view, IntersectionObserver-gated video with poster fallback, strike-through reveal. All fall back under reduced motion. Two easing curves; unify.

**landing-claims-and-assets.** The idea to copy: a page may state only counts derived from data (test), and imagery is regenerated by a script from real output. The script depends on the repo's database seed and renderer.

**vocabulary-registry-copy-governance.** Registry plus retired-term lint. Strengthen the lint to cover single-line JSX text before reuse.

**permission-matrix-and-member-ui.** The matrix is generated from `ROLES` and `ROLE_PERMISSIONS`, never typed by hand; it scrolls inside `.overflow-guard` with a `relative` positioning context (a lesson recorded in a comment: visually hidden cell text widened the document without it). Needs an RBAC module.

**ops-console-surfaces.** Kill switches, provider health (rates beside denominators), audit table (read-only, expandable diff), alerts (dedupe key shown). Domain data shapes.

**Domain verticals (review, brand profile, style library, knowledge, cost, asset/cast).** Not reusable as screens; mine them for patterns: GateChip (measured value on the chip), LookPlate (preview rendered from typed params, shared SVG grain filter), MoveStrip (contact sheet plays on hover), provenance badges (entered / confirmed / inferred), safe-area diagram in record pixel space.

**locale-formatters.** Drop-in utilities, but make locale and currency configurable and add tests (none exist).

**ui-architecture-contract.** The rules in `ARCHITECTURE.md` section "The design system" (never raw colour, one display face, radius ladder, skeleton not spinner, designed empty states), the barrel `ui/index.ts`, and `architecture.test.ts` rule 6 ("ui primitives carry no domain knowledge"). This is the cheapest high-value thing to carry into a new repo: the rules plus the test that enforces the import boundary.

## Coverage

Command run: `git -C /home/user/picasso ls-files | cut -d/ -f1-3 | sort | uniq -c | sort -rn | head -60` (1,125 tracked files).

Covered by this lens (read, and where noted rendered):

| Directory | Files | Coverage |
|---|---|---|
| `src/components/ui` | 72 | read in full; rendered in both themes |
| `src/components/shell` | 25 | read; rendered (login, landing indirectly) |
| `src/components/review` | 20 | headers and exports read; keyboard model read |
| `src/components/cost` | 12 | read (charts in detail) and rendered `StackedBar`, `TrendChart` |
| `src/components/craft` | 22 | headers and key components read |
| `src/components/dna` | 17 | headers and key components read |
| `src/components/knowledge` | 28 | headers and exports read; motion-list read |
| `src/components/settings` | 17 | permission matrix read; others by headers |
| `src/components/ops` | 9 | alert list read; others by headers |
| `src/components/job`, `plan`, `asset`, `cast` | 9 / 7 / 7 / 10 | headers and exports |
| `src/components/share`, `marketing`, `preflight` | 3 / 1 / 5 | read |
| `src/app/(marketing)` | 12 | read; rendered (hero, chapter, mobile) |
| `src/app/b`, `src/app/settings`, `src/app/knowledge`, `src/app/craft` | 36 / 14 / 17 / 9 | layouts, error and loading, key pages read; the rest by route name |
| `src/app` root (login, not-found, error, layout, globals.css) | - | read; login and 404 rendered |
| `src/stores` | 2 | read |
| `src/lib/utils.ts`, `src/lib/vocabulary.ts` | 2 | read |
| `src/lib/colour`, `src/lib/typography` | 8 / 14 | headers only; owned by platform lens, listed as `colour-science-lib` and in Localisation |
| `public/landing/*` | 44 frames, 9 video, 4 product shots | inventoried (1.8MB total); not analysed visually beyond screenshots |
| `tests/unit/ui` | 11 | read |
| `tests/unit/shell`, `review`, `marketing`, `architecture.test.ts` | 2 / 2 / 1 / 1 | read |
| `docs/ARCHITECTURE.md` (design system section), `README.md` | - | read |

Skipped, with reason (belong to the platform lens or are not visual):
- `src/lib/adapters` (36, includes `local-render` which paints the in-app imagery), `gates` (30), `pipeline` (28), `knowledge` (28), `planner` (27), `craft` (26), `video` (24), `learning` (19), `finishing` (17), `scorer` (11), `ledger` (11), `db` (11), `consent` (11), `provenance` (10), `jobs` (10), `domain` (9), `delivery` (9), `storage` (7), `observability` (7), `crypto` (7), `flags` (6), `auth` (6): server and domain logic.
- `src/server/queries` (21), `src/server/actions` (12), `src/app/api` (9): data access.
- `tests/unit/*` other than the UI-relevant ones above (pipeline, gates, compliance, planner, learning, security, ledger, knowledge, craft, adapters, platform, media): platform tests.
- `forge/`, `scorer/` (Python services), `drizzle/` (migrations), `scripts/` other than `landing-assets.mts` and `contact-sheet.mts` (seed, trace, migrate): platform.
- `.github/workflows/ci.yml`, `playwright.config.ts`, `vitest.config.ts`: read for the testing facts; devops belongs to the platform lens.

Not done: I did not run vitest, lint or typecheck in the scratch copy; I did not run an automated accessibility scan; secrets: none observed during this read (I did not open `.env.example` values or any credential store), so `secrets_found` is empty. Seen but not copied: the login page's demo-credentials hint prints a demo owner email, not a password.
