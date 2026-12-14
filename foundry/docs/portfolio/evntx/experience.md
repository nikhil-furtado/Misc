# evntx (Manch) - EXPERIENCE lens

Repo: `/home/user/evntx` (read-only). pnpm 10 + turbo monorepo named `manch`. Product: a finance and operations OS for Indian corporate and MICE event agencies (estimate -> PO -> bill -> payout -> invoice, GST and TDS aware). Lens: the visual and interaction layer. Canonical design spec is `docs/DESIGN.md` (the design system is called **Datum**); the code that implements it is `apps/web/src/app/globals.css`, `apps/web/src/app/fonts.ts` and `packages/ui/src` (73 components, 6 lib files, 2 hooks, about 10,100 lines of component code).

Screenshots (taken by running a read-only scratch copy of the repo, which was then stopped) are in `shots/`:
`01-design-specimen-top.png`, `02-instruments-light-dark.png`, `03-datatable-diff-light-dark.png`, `04-charts-light-dark.png`, `05-login-desktop.png`, `06-login-mobile-dark.png`.

Path shorthand used in the tables below: `ui/` = `packages/ui/src/components/`, `web/` = `apps/web/src/`.

## Design language

**Name and concept.** "Datum" - Swiss precision futurism, treated as an engineering control document. The surface is a warm paper plane (`#f7f7f4`) ruled by 2px "datum rules" (full-ink lines that open every section) and 1px hairlines. In-flow content never sits in cards and never has shadows; structure comes from rules, whitespace and a mono index number on each section. Only overlays (dialogs, menus, toasts) are elevated.

**Personality.** Calm, exact, unflashy, a little severe. It reads like a technical drawing or a ledger: left-aligned, tabular, caps micro-labels in wide-set Archivo, mono identifiers, square corners (2px), no illustration, no gradients, no blur, no emoji. One accent colour does all the signalling.

**Audience.** Indian event-agency owners, finance/accounts people, producers and project managers working long sessions in dense tables, plus external client approvers and vendors who arrive through a tokenised link on a phone (the portal). Density-first for the internal users, mobile-first for the external ones.

**Brand rules (from DESIGN.md and code).**
- One signal colour, international orange `#ff4f00` (light) / `#ff5a1f` (dark): it means "you / act / now". At most one signal primary per view; "more than about six signal uses on a screen means something decorates".
- Status is glyph shape plus a word, never colour alone (hollow square = draft, filled square = in progress, circle = live, checked square = done, triangle = needs attention, diamond = failed or blocked, half square = partial).
- Numbers are the heroes: Archivo's width axis (wdth 62-125) gives five "voices" from one family; money is always Archivo tabular lining figures, never mono. Mono (IBM Plex Mono) is for identifiers only (GSTIN, invoice numbers, cost codes, state codes).
- Light and dark are both designed (dark is a stepped palette, not an inversion). Documents keep paper colours in dark mode.
- Brand mark: `MANCH` (Devanagari "stage") wordmark in 125% width caps with 0.2em tracking, plus a 12px signal square sitting on a datum rule (`web/components/brand.tsx`). Tenants can white-label the client portal, emails and PDFs with their own accent colour.
- An explicit anti-slop table (never / instead) and a 7-point review checklist live in `docs/DESIGN.md` sections 3 and 14. Examples: no `rounded-xl|2xl|full` containers, no `shadow-*` on in-flow content, no `backdrop-blur`, no gradients, no palette classes such as `emerald-500`; every new token pair goes into `tokens.test.ts`.

**Eight principles (DESIGN.md section 2, paraphrased).** Rules not boxes; the number is the hero; one signal; status is shape plus word; show the working (tax trace, ledger); state the consequence before the button; density is a user preference; mechanical motion only.

**Measured adherence (greps on `web/` and `packages/ui/src`).** Palette-class leaks (`emerald|rose|amber|indigo|sky...-NNN`): 0 outside the documented paper-document and WhatsApp-preview exceptions. `backdrop-blur`: 0. Gradients: only the toast drain bar, a dev-only outbox dot pattern, and the PDF/email layers. The design language is real and enforced in the code, with the gaps listed under Inconsistencies.

## Tokens

All tokens are plain hex CSS custom properties declared on `:root, .theme-light` and `.dark` in `apps/web/src/app/globals.css` (752 lines), aliased to the shadcn variable contract and exposed to Tailwind v4 through `@theme inline`. Light value / dark value.

### Surfaces, ink and lines

| Token | Light | Dark | Use |
|---|---|---|---|
| `--canvas` | `#f7f7f4` | `#111110` | Page plane |
| `--surface-1` | `#ffffff` | `#171716` | Inputs, popovers, raised areas |
| `--surface-2` | `#f0f0ec` | `#1d1d1b` | Hover, side panels, table heads |
| `--surface-3` | `#e7e6e1` | `#262624` | Pressed, selected |
| `--surface-sunken` | `#ecebe6` | `#0a0a09` | Wells, document backdrops |
| `--surface-inverse` | `#0e0e0d` | `#edede8` | Toasts, tooltips, keycaps on inverse |
| `--ink-1` | `#0e0e0d` | `#edede8` | Primary text |
| `--ink-2` | `#45443f` | `#b9b8af` | Secondary text, icons |
| `--ink-3` | `#64635c` | `#8f8e86` | Metadata, placeholders |
| `--ink-4` | `#9c9b93` | `#66655f` | Disabled, decorative |
| `--line-1` | `#e4e3dd` | `#252523` | Row hairlines |
| `--line-2` | `#d3d2cb` | `#33332f` | Field borders, dividers |
| `--line-3` | `#8f8e86` | `#6c6b65` | Strong borders |
| `--line-datum` | `#0e0e0d` | `#8f8e86` | 2px section rules |
| `--line-ink` | `#0e0e0d` | `#d8d7d0` | Ink borders (checkbox, ink button) |
| `--scrim` | `rgb(14 14 13 / 0.32)` | `rgb(0 0 0 / 0.62)` | Overlay backdrop |

### Signal and state colours

| Token | Light | Dark |
|---|---|---|
| `--signal` | `#ff4f00` | `#ff5a1f` |
| `--signal-hover` / `--signal-press` | `#ff6a26` / `#e84600` | `#ff7440` / `#e84e14` |
| `--signal-edge` / `--signal-ink` | `#d94100` / `#c43c00` | `#ff5a1f` / `#ff7a45` |
| `--signal-wash` / `--on-signal` | `#ffe9de` / `#0e0e0d` | `#2e1a10` / `#0e0e0d` |
| `--ring` (focus) | `#d94100` | `#ff5a1f` |
| `--positive` (mark, wash) | `#1f7a3a` (`#2a9449`, `#e6f2e8`) | `#4cc274` (`#3daa5f`, `#10241a`) |
| `--caution` (mark, wash) | `#8a5a00` (`#b87f00`, `#fbf0d9`) | `#f2b53a` (`#e0a21c`, `#2a2010`) |
| `--critical` (mark, wash) | `#c4182f` (`#e02d45`, `#fbe7e9`) | `#ff6b78` (`#f0475a`, `#2c1316`) |
| `--info` (mark, wash) | `#2b54c8` (`#2f5bd9`, `#e7edfb`) | `#7c9dff` (`#4d78f0`, `#121a30`) |
| `--on-state` | `#ffffff` | `#0e0e0d` |

Note the primary button uses an ink label on signal orange (`--on-signal #0e0e0d`), not white, to keep contrast.

### Data-visualisation tokens

| Token | Light | Dark |
|---|---|---|
| `--viz-1..8` (categorical) | `#2f5bd9 #b27d00 #d54c8c #7d8a00 #9b3d8a #2f8a2f #6a4bd0 #12a086` | `#4d78f0 #be8200 #db5f96 #8f9a14 #b462a6 #3a9a3a #8f7bee #1a9e80` |
| `--viz-seq-1..4` (sequential blue ramp) | `#93abee #5f82e3 #2f5bd9 #1c3a94` | `#2c4db0 #4570e6 #7895f2 #afc2fa` (reversed so "more" stays more salient) |
| `--viz-context-1/2` (context series) | `#45443f #8f8e86` | `#8f8e86 #55544f` |
| `--viz-grid` / `--viz-axis` | `#e4e3dd` / `#b9b8b0` | `#252523` / `#3c3c38` |
| `--progress-1..3` (meters) | `#adaca4 #6e6d66 #0e0e0d` | `#4a4945 #8f8e86 #edede8` |

### Typography

| Item | Value | Source |
|---|---|---|
| Sans | Archivo variable, wght 100-900, wdth 62-125; latin and latin-ext faces (latin-ext carries the rupee sign U+20B9 and is preloaded); `display: swap`, `adjustFontFallback: false` | `web/app/fonts.ts` via `next/font/local`, packages `@fontsource-variable/archivo` |
| Mono | IBM Plex Mono 400/500, latin + latin-ext (ext not preloaded), rendered at `0.885em` via `font-id` | `@fontsource/ibm-plex-mono` |
| Voices (utilities in globals.css) | `lbl` 125% caps; `lbl-th` 104% caps (table heads); `lbl-field` 112% caps (form labels); `fig` 116% wt 350; `ledger` 112% wt 420; `display` 108% wt 560; default text 100%; `num` tabular lining; `font-id` mono; `unit` (small unit suffix) | globals.css |
| Scale | `text-fig-hero` 48/48; `text-fig-l` 30/30; `text-readout` 22/26; `text-title` 26/32; `text-title-sm` 22/28; `text-section` 14/20 (wt 620); `text-body` and `text-dense` 13/20; `text-meta` 12/16; `text-2xs` 11/14; `text-label` 10.5/12 | globals.css `@theme inline`, DESIGN.md 5.3 |
| Body defaults | 13px / 20px, `font-stretch: 100%`, `text-wrap: balance` on headings and `pretty` on paragraphs, selection colour = signal wash | globals.css base layer |
| Mobile inputs | 16px text below `md` to prevent iOS zoom, 13px (`text-dense`) from `md` | `ui/input.tsx` |

### Spacing, grid, radius, elevation

| Item | Value |
|---|---|
| Grid | 4px baseline; scale 2 4 6 8 12 16 20 24 32 40 48 64 (DESIGN.md 6); sections separated by 24-32px; section header 40px tall |
| Shell | Sidebar 14.5rem (232px) -> 3.5rem icon rail; mobile sheet 18rem; top bar 48px; content `max-w-[1680px]`; padding 16 / 24 / 32px at base / `sm` / `lg` |
| Canonical splits | Event: fluid + 20rem rail. Bill review: document well beside review column at `xl`. Estimate: fluid sheet + 18rem sticky summary at `2xl`. Portal: fluid document + 20rem decision column at `lg`. Settings: 13rem nav + 1fr. Detail pages: `DetailGrid` 1fr + 20/21rem |
| Radius | `--radius: 2px`; `xs..lg` = 2px; `xl..3xl` = 4px (overlays); avatars are squares; the switch is the only rounded control |
| Shadow | `--shadow-2xs..md` = none; `--shadow-lg/xl/2xl/overlay` = `--overlay-shadow`; `--shadow-toast` = `--toast-shadow` |
| `--overlay-shadow` | light `0 0 0 1px var(--line-2), 0 2px 4px -2px rgb(14 14 13/.08), 0 18px 40px -16px rgb(14 14 13/.28)`; dark `0 0 0 1px var(--line-2), 0 24px 56px -12px rgb(0 0 0/.75)` |
| `--toast-shadow` | `0 10px 28px -12px rgb(14 14 13/.45)` |
| Breakpoints | Tailwind v4 defaults (sm 640, md 768, lg 1024, xl 1280, 2xl 1536); no custom `--breakpoint-*`; `use-mobile` hook switches at <768px; verified at 1440x900 and 390x844; `ReadoutStrip` uses container queries |

### Density (per-user, drives row and control heights)

| Mode | `--row-h` | `--ctl-h` | `--cell-x` | Default for |
|---|---|---|---|---|
| comfortable | 40px | 36px | 16px | Client portal, first run |
| compact (default) | 32px | 32px | 12px | Everything else |
| dense | 28px | 28px | 10px | Estimate grid, reconciliation, bulk review |

Utilities `h-row` / `h-ctl`; any subtree can set its own `data-density`.

### Motion

| Interaction | Duration | Easing | What moves |
|---|---|---|---|
| Hover, press | 90ms | `--ease-out cubic-bezier(0.2,0.8,0.2,1)` | colour/border only |
| Focus ring | 0ms | none | appears instantly (2px `--ring`) |
| Menu, popover, tooltip | 160ms in / 90ms out | ease-out | opacity + 4px offset |
| Dialog, command palette | 160-240ms | `--ease-snap cubic-bezier(0.3,0,0,1)` | opacity + scale .985 -> 1, scrim fades |
| Toast | 240ms in | ease-snap | rises bottom-left; 2px bar drains over 6s |
| Live / changed | 1.4s x 3 | `steps(2, jump-none)` | `animate-blink` on a glyph, then stops |
| Approve row | 420ms | linear | `animate-flash-positive` |
| Charts | none | none | `isAnimationActive={false}` |
| Shimmer | disabled (`--animate-shimmer: none`) | | skeletons are static `surface-2` |
| `--ease-in-out` | `cubic-bezier(0.65,0,0.35,1)` | | defined, used sparingly |

`prefers-reduced-motion` zeroes every animation and transition. Keyframes defined: `blink`, `fade-up` (0.16s), `drain`, `flash-positive`, `caret-blink`.

### Iconography

`lucide-react` at 16px (14px in dense toolbars), stroke 1.5-2, `ink-2` (`ink-3` metadata, `ink-1` active). Icons on navigation, actions and metadata only; never on section headings, never inside tinted chips, never as status. Status uses the 7 hand-drawn SVG glyphs in `ui/glyph.tsx` on a 10x10 viewBox with `currentColor` (survive forced-colours mode). Keycap modifiers (command, shift, option, control, enter) are drawn as SVG because Archivo and Plex lack the glyphs.

## Theming mechanism

1. **Class strategy.** `next-themes` `ThemeProvider` (`attribute="class"`, `defaultTheme="system"`, `enableSystem`, `disableTransitionOnChange`, CSP nonce forwarded) wraps the app in `web/components/providers.tsx`; the wrapper is `ui/theme-provider.tsx`. Toggle UI is `web/components/shell/theme-toggle.tsx`.
2. **Forceable subtree.** `@custom-variant dark (&:where(.dark, .dark *):not(:where(.theme-light, .theme-light *)))` plus tokens declared on both `:root, .theme-light` and `.dark`, so any region can be forced light or dark (the `/design` specimen renders both themes side by side this way; PDFs and documents stay on paper).
3. **Token flow.** Raw hex tokens -> shadcn contract aliases (`--background`, `--foreground`, `--primary`, `--muted-foreground`, `--border`, `--ring`, `--destructive` ... all mapped onto Datum tokens) -> `@theme inline` maps to Tailwind colour utilities (`bg-surface-1`, `text-ink-3`, `border-line-2`, `bg-signal`, `text-critical`, `bg-viz-3` ...). Legacy shadcn utilities therefore still render in the Datum palette.
4. **No flash.** `<meta name="theme-color">` is set per scheme in the root `viewport` (`#f7f7f4` / `#111110`); `<html lang="en-IN" suppressHydrationWarning>`; the density preference is applied to `<html data-density>` by an inline script (`DENSITY_SCRIPT`, nonce from the `x-nonce` request header) before paint.
5. **Persistence.** Theme: next-themes' localStorage key. Density: `localStorage['manch-density']`. Sidebar: cookie `sidebar_state`. Tenant GSTIN: cookie `manch_gstin`.
6. **White-label.** Client portal sets a `--portal-brand` CSS variable from the tenant brand colour; emails and PDFs take a per-tenant `accent` (default indigo `#4F46E5`) with `tint()` / `shade()` / `contrastText()` helpers; brand colour is regex-validated in `web/lib/schemas.ts` and `admin-schemas.ts`.
7. **Special modes.** `@media (forced-colors: active)` rules, `@media print` (drops the shell), `prefers-reduced-motion`, `:focus-visible` with an unlayered `--tw-outline-style: solid` fix so Tailwind v4's outline reset cannot hide the ring.
8. **Verification.** `apps/web/test/tokens.test.ts` parses globals.css and asserts about 40 WCAG contrast pairs per theme (text on every surface, signal on canvas, state colours on washes, the focus ring, viz colours against surfaces).

## Component inventory

All in `packages/ui/src/components/` (`ui/`) unless a `web/` path is given. The package is consumed as TypeScript source (`package.json` exports `.`, `./lib/*`, `./hooks/*`, `./components/*`; barrel `index.ts` exports about 90 modules). It never imports `next/*`: navigation goes through `LinkProvider`/`AppLink`/`useNavigate` (`ui/link.tsx`), wired by `RouterBridge` in `providers.tsx`. Generality: 5 = drop into any app unchanged, 1 = domain-bound.

| Component | Path | Props / variants | States | A11y | Deps | Gen. |
|---|---|---|---|---|---|---|
| Button | `ui/button.tsx` | cva variants `default` (signal fill, ink label), `destructive`, `outline`, `secondary`, `ghost`, `link`, `success` (same as ink), `ink`; sizes `default`(h-ctl) `sm` `xs` `lg` `icon` `icon-sm` `icon-xs` `icon-lg`; `asChild`; `loading` | hover 90ms, press, focus ring, disabled (opacity 45), loading spinner | `aria-busy` while loading, 2px focus ring | radix Slot, cva, lucide | 5 |
| Input, Textarea | `ui/input.tsx`, `ui/textarea.tsx` | `inputBaseClass` (`field-edge`, `h-ctl`), read-only dashed border | focus ring, invalid, read-only, disabled | 16px text on mobile, `aria-invalid` | cn | 5 |
| Select | `ui/select.tsx` | Select / Trigger / Content / Item / Group / Label | open, disabled, scroll buttons | radix semantics | radix-ui | 5 |
| Checkbox, RadioGroup, Switch | `ui/checkbox.tsx`, `ui/radio-group.tsx`, `ui/switch.tsx` | 2px square checkbox filled ink; switch is the only rounded control, ink track (never signal) | checked, indeterminate, focus, disabled | radix | radix-ui | 5 |
| Label, Form | `ui/label.tsx`, `ui/form.tsx` | `Form`, `FormField`, `FormItem`, `FormLabel` (optional marker), `FormControl`, `FormMessage` (diamond glyph + critical text), `FormDescription` | error, optional | `aria-describedby`/`aria-invalid` wiring | react-hook-form | 5 |
| Badge, Code | `ui/badge.tsx` | outlined 18px 2px-radius tags; `toneBadgeClass`, `toneDotClass`, `toneTextClass` maps; `Code` identifier tag (mono) | tones neutral/positive/caution/critical/info/signal | text + tone, no colour-only meaning | cva | 5 |
| Glyph, Status, StatusBadge | `ui/glyph.tsx`, `ui/status-badge.tsx`, `packages/ui/src/lib/status.ts` | 7 shapes; `StatusBadge kind status`; `LIFECYCLES` map for 12 kinds; `statusDef` humanises unknown values; `statusOptions` for filters | live blinks 3x then stops | glyph is `aria-hidden`, word carries meaning | none | 4 |
| Section | `ui/section.tsx` | datum rule, 40px header, mono index, title, inline meta, right action; index doubles as digit jump key | | `h2` with `tabIndex -1` for focus after jump | cn | 5 |
| PageHeader | `ui/page-header.tsx` | `PageHeader` title/description/actions/crumbs; `PageCrumbsProvider` sends crumbs to the top bar | | landmark order | context | 5 |
| Readout, ReadoutStrip | `ui/readout.tsx` | `Readout` (label, figure, unit, delta, sparkline slot, note), `ReadoutStrip` (container-query grid), `Sparkline`, `Gauge`, `MicroBars`, `SplitBar` | loading, empty | label+value text; figures `num` | none | 5 |
| SegmentMeter, UtilisationBar | `ui/meter.tsx` | 20-segment meter with tick, over-budget segments turn critical; utilisation bar vs reference | normal, over | `role=meter` with aria-valuenow/min/max | none | 5 |
| MetricDelta, KpiCard | `ui/metric-delta.tsx`, `ui/kpi-card.tsx` | delta with true-minus and tone; KpiCard is a compat shim that renders a readout cell | | text sign + tone | none | 4 |
| Money | `ui/money.tsx` | paise integer in, `compact`, `tone="auto"`, `wholeRupees`, `.00` in ink-3, true minus U+2212 | negative, zero, null | text only | `lib/format.ts` | 4 (INR) |
| MoneyInput | `ui/money-input.tsx` | rupee text field <-> integer paise; Indian grouping on blur | focus, invalid | labelled, `inputmode=decimal` | `lib/format.ts` | 4 (INR) |
| DataTable | `ui/data-table.tsx`, `ui/data-table-parts.tsx` | TanStack Table 8: sort, global search, faceted filters, column visibility, density switch, row selection + floating bulk bar, pagination (25), sticky header, skeleton rows, empty vs no-results, CSV export (BOM, `csvEscape` formula-injection guard), row `href` with cmd-click new tab, mobile card layout (`MobileRows`) | loading, empty, filtered-empty, selected | roles, sortable header buttons, keyboard row nav | @tanstack/react-table, cva | 5 |
| Table | `ui/table.tsx` | datum-ruled plain table, `lbl-th` heads, right-aligned numerics | | semantic table | none | 5 |
| DiffTable | `ui/diff-table.tsx` | before -> after cells, N/M/R gutter (new/modified/removed), struck-through old values, v2 -> v3 header, total row | added, modified, removed | gutter letter + text, not colour alone | none | 4 |
| Timeline, Stepper | `ui/timeline.tsx`, `ui/stepper.tsx` | horizontal stepper = 3px rule track with a CURRENT tag; vertical = squares; timeline = rule + dated entries | done, current, upcoming, blocked | `aria-current=step` | none | 4 |
| Dialog, AlertDialog | `ui/dialog.tsx`, `ui/alert-dialog.tsx` | 4px radius, `shadow-overlay`, 240ms snap; Header/Body/Footer/Title/Description | open/closed | focus trap, labelled | radix-ui | 5 |
| Sheet, Drawer | `ui/sheet.tsx`, `ui/drawer.tsx` | side sheet with `SheetBody` scroll region; vaul drawer for phone flows | | focus trap, `Esc` | radix-ui, vaul | 5 |
| Popover, HoverCard, Tooltip | `ui/popover.tsx`, `ui/hover-card.tsx`, `ui/tooltip.tsx` | inverse tooltip, 300ms delay, `SimpleTooltip` wrapper | | `aria-describedby` | radix-ui | 5 |
| DropdownMenu, ContextMenu | `ui/dropdown-menu.tsx`, `ui/context-menu.tsx` | items, checkbox/radio items, sub-menus, shortcuts | | roving focus | radix-ui | 5 |
| Command | `ui/command.tsx` | cmdk dialog, 17px input with signal caret, 3px signal edge on selected item, `commandScore` ranking | | listbox semantics | cmdk | 5 |
| Tabs | `ui/tabs.tsx` | `segmented` and `underline` variants; 2px signal underline | | roving tabindex | radix-ui | 5 |
| Breadcrumb, Pagination | `ui/breadcrumb.tsx`, `ui/pagination.tsx` | | | `aria-label`, `aria-current` | none | 5 |
| Accordion, Collapsible | `ui/accordion.tsx`, `ui/collapsible.tsx` | | open/closed | radix | radix-ui | 5 |
| Avatar, AvatarStack | `ui/avatar.tsx`, `ui/avatar-stack.tsx` | square avatars; initials fallback; `avatarTint` is a no-op | | alt/initials | none | 5 |
| Progress, Toggle, ToggleGroup, Separator, ScrollArea | `ui/progress.tsx` etc. | `ToggleGroup` also used for the density switch | | radix | radix-ui | 5 |
| Skeleton | `ui/skeleton.tsx` | static `surface-2` block (no shimmer) | | `aria-hidden` | none | 5 |
| EmptyState | `ui/empty-state.tsx` | left-aligned, drawn 24px glyph, title, hint, action; `columns` prop renders skeleton table heads | | | none | 5 |
| InlineAlert | `ui/inline-alert.tsx` | 2px left rule; tones; `role=alert` (critical) or `role=status` | | live regions | none | 5 |
| ValidationList | `ui/validation-list.tsx`, `lib/validation.ts` | blocking vs warning items; warnings need an acknowledgement reason | | list semantics | none | 4 |
| Toaster | `ui/sonner.tsx` | inverse toast, bottom-left, 380px, gap 8, 6s, draining 2px bar, offset by sidebar width and lifted above sticky footers | | sonner live region | sonner | 5 |
| Consequence kit | `ui/consequence.tsx` | `Ledger`/`LedgerRow` (operator gutter + - =), `ConsequenceList` ("When you approve"), `ConsequenceFooter` (sticky, `data-sticky-footer`) | | | none | 4 |
| ConfirmApprove | `ui/confirm-approve.tsx` | AlertDialog; consequences listed; primary restates the amount; ack checkbox; `blockedReason`; danger tone; async `onConfirm` (error keeps dialog open) | pending, error, blocked | Ctrl/Cmd+Enter confirms | radix AlertDialog | 4 |
| ReasonDialog | `ui/reason-dialog.tsx` | min 10 chars, suggestion chips, audit-log notice | | labelled textarea | none | 4 |
| MaskedField | `ui/masked-field.tsx` | masked value with time-boxed reveal | masked, revealed | button label, live announce | none | 4 |
| FileDropzone | `ui/file-dropzone.tsx` | 20MB default, accept list, camera capture on mobile | drag, error | keyboard-activatable | none | 4 |
| DatePicker, Calendar, DateRangePicker | `ui/date-picker.tsx`, `ui/calendar.tsx` | ISO `YYYY-MM-DD` string API, Monday week start | | day-picker a11y | react-day-picker v9 | 4 |
| InputOTP | `ui/input-otp.tsx` | 6-digit slots | | one-time-code autocomplete | input-otp | 5 |
| DescriptionList, CopyButton, RelativeTime | `ui/description-list.tsx`, `ui/copy-button.tsx`, `ui/relative-time.tsx` | | copied | live feedback | none | 5 |
| Kbd, Shortcut | `ui/kbd.tsx` | `Shortcut keys=['mod','k']` renders platform-aware SVG modifiers | | `aria-hidden` | `hooks/use-platform.ts` | 5 |
| Sidebar family | `ui/sidebar.tsx` (609 lines) | Provider, Sidebar (`collapsible=icon\|offcanvas`), Header, Content, Group, Menu, MenuItem, MenuButton, Rail, Inset, Trigger; cookie state; Ctrl/Cmd+B; mobile sheet | expanded, rail, mobile | landmarks, tooltips in rail | cookie, `use-mobile` | 5 |
| ChartContainer family | `ui/chart.tsx` | `ChartContainer`, `ChartTooltip`, `ChartLegend`, `ChartPanel` (Chart / Table toggle, legend-to-live-readout), `ChartReadoutBridge`; re-exports Recharts primitives | loading, table twin | `role=img` + headline `aria-label`, data table twin | recharts 3 | 5 |
| MoneyStrip | `ui/money-strip.tsx` (625 lines) | seven-number event money chain, `chain` or `cells` layout | | | none | 2 |
| TaxTrace | `ui/tax-trace.tsx`, `lib/trace.ts` | "show the working" for GST/TDS | | | none | 2 |
| Card | `ui/card.tsx` | alias that renders a `Section` (kept for shadcn compat) | | | none | 3 |
| ThemeProvider, DensitySwitch | `ui/theme-provider.tsx`, `ui/density.tsx` | `useDensity`, `DensitySwitch`, `DENSITY_SCRIPT` | | | next-themes | 5 |
| AppShell | `web/components/shell/app-shell.tsx` | skip link, SidebarProvider, AppSidebar, TopBar, `<main id=main>`, palette, shortcuts dialog, quick-action dialogs, GoHint | | skip link | ui | 3 |
| AppSidebar | `web/components/shell/app-sidebar.tsx` | brand row, TenantSwitcher, capability-filtered groups, disclosure or flyout parents, setup progress strip, Settings, UserMenu, ThemeToggle | collapsed rail | tooltips in rail | ui | 3 |
| TopBar | `web/components/shell/top-bar.tsx` | 48px; FY period readout; crumbs; palette field (max 340px); notifications; "New" menu (key C) | | | ui | 3 |
| TenantSwitcher | `web/components/shell/tenant-switcher.tsx` | org + GSTIN popover with search, persisted cookie | | labelled trigger | ui | 2 |
| CommandPalette | `web/components/shell/command-palette.tsx` (484 lines) | scope chips All / Actions / Pages / Records / Settings, signal-underlined match highlight, preview pane, latency footer | | | cmdk | 3 |
| Shell hotkeys | `web/components/shell/shell-provider.tsx` | Cmd/Ctrl+K, `/`, `?`, G-then-letter within 1500ms, Alt+N, C, digits 1-9 jump to `data-section-index` | pending-G hint | ignores typing targets and open overlays | tRPC | 3 |
| NotificationsPopover | `web/components/shell/notifications-popover.tsx` | optimistic read state with persisted mark-read | | | tRPC | 2 |
| StatusScreen | `web/components/status-screens.tsx` | left-aligned, 2px ink rule, mono code, display title | | | ui | 4 |
| SaveBar | `web/components/save-bar.tsx` | sticky bottom unsaved-changes bar | dirty, saving | | ui | 4 |
| NavTabs | `web/components/nav-tabs.tsx` | URL-driven underline tabs | | | ui | 4 |
| PageSkeletons | `web/components/page-skeletons.tsx` (257 lines) | list, detail, KPI-row skeletons | | | ui | 3 |
| Layout helpers | `web/components/layout.tsx` | `DetailGrid`, `Stack` (gap-7), `MetaItem`, deprecated `StatStrip` | | | ui | 4 |
| BrandMark | `web/components/brand.tsx` | `ManchMark`, `ManchWordmark` | | | none | 1 |
| Charts (domain) | `web/components/charts.tsx` (522 lines) | `AgeingChart`, `CashflowChart` (emphasis form), `PipelineChart`, `FunnelLedger`; NBSP + true-minus tick formatters | | table twin | recharts | 2 |
| DocFrame | `web/app/(app)/estimates/_components/doc-frame.tsx` | A4 820px sandboxed iframe scaled to column, CSP `script-src 'none'` | | | none | 3 |
| DocumentViewer, BillPaper | `web/components/document-viewer.tsx`, `bill-paper.tsx` | HTML stand-in for a scanned bill, uses paper colours | | | none | 2 |
| PipelineBoard | `web/app/(app)/pipeline/_components/pipeline-board.tsx` | kanban with dnd-kit pointer + keyboard sensors, `DragOverlay`, list/board toggle, stale-in-stage cue | dragging, over | keyboard sensor | @dnd-kit/core | 3 |
| Estimate grid | `web/app/(app)/estimates/[id]/_components/grid.tsx` (1092 lines), `cells.tsx`, `editor-store.ts`, `tsv.ts` | virtualised spreadsheet rows sized by density, zustand store, TSV paste, section rows, inline issue highlighting | editing, invalid | | @tanstack/react-virtual, zustand | 3 |
| Onboarding wizard | `web/app/onboarding/_components/onboarding-wizard.tsx`, `steps.ts` | 6 steps, focuses the heading on step change | | focus management | ui Stepper | 3 |
| Login screens | `web/app/login/layout.tsx`, `_components/login-form.tsx`, `code-form.tsx`, `passkey.ts` | two-column, OTP auto-submit, passkey button | | | simplewebauthn | 4 |
| Portal view | `web/app/portal/[token]/_components/portal-view.tsx`, `link-state.tsx`, `web/components/portal/*` | tenant-branded, mobile decision bar, consequences list, tabs, privacy banner | | safe-area padding | ui | 3 |
| Design specimen | `web/app/design/page.tsx`, `_components/specimens.tsx` (1410 lines), `sections.ts` | 12 sections, each rendered in light and dark | | | ui | 4 |

## Layouts and page templates

- **App shell** (`web/components/shell/app-shell.tsx`): skip link -> sidebar (14.5rem, collapsible to a 3.5rem rail, off-canvas sheet below `md`) -> 48px top bar (crumbs or period readout, Cmd+K field, notifications, "New" menu) -> `<main id="main">` with `max-w-[1680px]`, padding 16/24/32. Brand row, tenant/GSTIN switcher, capability-filtered nav groups (home, sell, deliver, money, finance), setup progress strip, Settings, user menu, theme toggle.
- **Auth layout** (`web/app/login/layout.tsx`): two columns. Left aside on `surface-2` with the product line, a five-node "money chain" track (Estimate -> PO -> Bill -> Payout -> Invoice, last node signal), three numbered claims, mono caps footer. Right: a `max-w-sm` form. On mobile only the mark and form remain (see `shots/05` and `shots/06`).
- **Dashboard** (`web/app/(app)/page.tsx`): numbered sections ("01 Needs attention" with verb-keyed attention rows, "02 Events in production" with 3px stage-track ticks, and so on) over a lead `ReadoutStrip`.
- **List page**: PageHeader + lead ReadoutStrip + DataTable (filters, density, export). Mobile collapses rows to cards.
- **Detail page**: `DetailGrid` (fluid + 20/21rem rail), sections with datum rules, `NavTabs` for sub-views, `MoneyStrip` for money numbers.
- **Settings**: `grid 13rem + 1fr` with an 11-page nav (`SETTINGS_NAV`).
- **Review screens**: bill review = document well beside the review column at `xl`; estimate = fluid sheet plus sticky 18rem summary at `2xl`; both end in a `ConsequenceFooter`.
- **Client portal** (`web/app/portal/`): no shell, mobile-first (usable at 360px), tenant-branded, fixed decision bar with `pb-[max(0.75rem,env(safe-area-inset-bottom))]`, tabs for document / history, privacy banner, friendly link-state pages (expired, used, revoked) with a mono state code.
- **Onboarding**: stepper + one step per screen; sample-event step.
- **Status/error pages**: `StatusScreen` (404, 500, forbidden), `global-error.tsx` with inline-styled Datum hexes so it renders when CSS fails.
- **Specimen page** (`/design`, dev-only behind `MANCH_DESIGN_ROUTE`): 12 sections (Foundations, Instruments, Buttons, Inputs, Badges and status, Money and metrics, Data display, Tables, Feedback, Overlays, Navigation, Charts), each rendered in a light block and a dark block (see `shots/01` to `shots/04`).
- **Documents** (`packages/pdf`, email layout): A4 documents (quotation, invoice, PO, receipt voucher, remittance advice, cost summary, event P&L) and a 600px branded email; both use a separate, softer visual language (see Inconsistencies).
- **Route inventory**: about 70 pages across `(app)` (account, bills, clients, estimates, events, invoices, payables, payouts, pipeline, procurement, receipts, reconciliation, reports x7, settings x12, sync, tax, vendors), `login` (+ mfa, verify), `onboarding`, `portal/[token]` (+ invoice, vendor po/rfq), `ops` (+ login, break-glass, rules), `dev/outbox`, `dev/pay`, `design`.

## UX patterns

- **Keyboard first.** Cmd/Ctrl+K palette with scope chips and a preview pane; `/` search; `?` shortcuts dialog; "G then letter" navigation (1500ms window, floating hint); `C` new-record menu; Alt+N new brief; digits 1-9 jump to a numbered section; Cmd/Ctrl+B sidebar; Cmd/Ctrl+Enter confirms an approval dialog. All suppressed while typing or while an overlay is open. Keycaps are aria-hidden.
- **State the consequence before the button.** `ConsequenceList` / `ConsequenceFooter` list what will happen ("30,000 cost posted to ... ; 600 TDS held ... ; 34,800 payable to ..."); the primary button restates the amount ("Approve 34,800.00"). `ConfirmApprove` blocks on a maker-checker reason, requires an acknowledgement when needed, and keeps the dialog open with an inline error if the server rejects.
- **Reasons are first-class.** `ReasonDialog` requires 10+ characters with suggestion chips and tells the user it goes to the audit log; warnings in `ValidationList` need a reason, blockers cannot be overridden.
- **Show the working.** `Ledger`, `TaxTrace`, `DiffTable` expose how a number was derived or what changed between versions.
- **Status is shape + word.** Everywhere (tables, board, timeline, lists); status words come from the `LIFECYCLES` map; unknown statuses degrade to a humanised neutral label.
- **Density as preference.** Per-user toggle, per-region defaults (portal comfortable, estimate grid dense).
- **Tables.** Sticky header, 32px compact rows, right-aligned tabular numerics, faceted filters, saved visibility, bulk bar that floats on selection, whole-row links with cmd-click new tab, CSV export with BOM and injection escaping, skeleton rows, different empty vs no-results messages.
- **Forms.** React Hook Form + Zod, inline messages with a diamond glyph, `FormLabel` marks optional fields (not required), 16px inputs on mobile, `SaveBar` for dirty forms, `MoneyInput` accepts typed rupees and stores integer paise.
- **Sensitive data.** `MaskedField` shows PAN/bank values masked and reveals them for a short time.
- **Feedback.** Toasts bottom-left, 6s with a draining bar when an action (Undo) is offered; inline alerts for page-level problems; integration failures park in a visible queue rather than failing silently (PRD 8).
- **Loading.** Static skeletons (no shimmer); empty states are left-aligned with a drawn glyph and the next action; `columns` skeleton heads keep table layout stable.
- **Charts.** Every chart has a Chart | Table toggle (the table is the accessible twin), hovering a legend entry drives a live readout, no animation on load, ordinal data uses the sequential ramp and categorical data the validated 8-slot palette.
- **Mobile.** Sidebar becomes a sheet, tables become cards, vaul drawers for phone flows, 16px inputs, safe-area-aware sticky decision bar in the portal, camera capture in `FileDropzone`. There is no bottom tab bar.
- **Onboarding.** First-run guided setup (organisation, GSTINs and states, numbering, cost codes, vendors and clients, sample event); heading focus moves on each step; a setup progress strip stays in the sidebar until done; the sample event can be deleted.
- **Auth.** Email code (6-digit OTP, auto-submit), passkey, optional TOTP MFA for owner and finance; external approvers use signed links, no account.

## Content and copy

- **Voice.** Plain, direct, second person, no hype. Headlines state the benefit in one sentence ("The operating system for event agencies that care about margin."). Body copy is short factual clauses ("Estimate -> PO -> bill -> payout -> invoice, with GST and TDS computed per rule version."). Buttons are verb + object ("Email me a sign-in code", "Sign in with a passkey", "Approve 34,800.00", "Reject").
- **Microcopy patterns.** Placeholders are example values (`you@company.in`); helper text explains consequences ("Client approvers and vendors don't need an account - they use the secure link in their email or WhatsApp."); status words are short and past-tense or state nouns (Paid, Needs reason, Sync failed, Awaiting IRN, Live, Draft). Empty states say what will appear and how to create it. Link-state pages are friendly with a mono code for support.
- **Terminology** (Appendix D of `docs/PRD.md` is the glossary): estimate (versions v1, v2...), quotation, PO, RFQ, bill, payable, payout batch, invoice, receipt, TDS, GST, GSTIN, IRN (e-invoice), SAC, cost code, maker-checker, "event" (a won opportunity with a baseline budget), "brief" (a new opportunity), "tenant" in code vs "organisation" in the UI.
- **Formats.** Money `12,34,567` or `₹12,34,567.00`; compact `₹77.6 L`, `₹4.41 Cr`; true minus U+2212; percentages 1 dp, point differences "-1.3 pts"; dates "12 Nov 2026" in prose, "07 Oct" in tables, "12 Oct 2026, 3:04 pm IST" in messages; period readout "FY26-27 - P07 OCT"; identifiers in mono.
- **Caps labels.** Overlines and table heads are caps with wide tracking (`lbl*` utilities), numbered with mono indices ("01 CASH POSITION - FYTD").
- **Email and WhatsApp.** `packages/integrations/src/messaging/templates/registry.ts` (about 1200 lines) holds subject/body copy ("Your quotation for X is ready", "Hi Name,", sign-offs "Warm regards," / "Thank you,", amounts with the rupee sign); `format.ts` enforces WhatsApp param rules (no newlines or tabs, max 1024 chars); DPDP footer line in every email; plain-text alternative generated.
- **Compliance microcopy.** "Data stored in India - DPDP Act 2023 - two-factor for owner and finance" in the login footer.

## Localisation

- **Language.** English only (`<html lang="en-IN">`); all strings are hard-coded in components. No i18n library, no message catalogue. PRD lists Hindi labels as P2 (not built). The PDF root element declares `lang="en"` (not `en-IN`).
- **Currency and numbers.** INR only; Indian lakh/crore grouping via `packages/ui/src/lib/format.ts` (404 lines: `formatINR`, `formatINRCompact`, `formatINRWords`, `parseINRToPaise`, `formatBps`, `formatQtyMilli`, `formatNumberIN`, date range and relative-time helpers, `fyOf`, `maskPan`). Integer paise, basis points for rates, milli-units for quantities. 212-line test file `packages/ui/test/format.test.ts`.
- **Dates and time.** IST throughout, Indian financial year (Apr-Mar) readout, Monday week start in the calendar; `web/lib/business-date.ts`.
- **India data.** `web/lib/india.ts` (state codes, GST state names); GSTIN/PAN/IFSC patterns in schemas.
- **Fonts.** Archivo latin-ext carries the rupee sign. No Devanagari font is loaded (the brand's Devanagari reference exists only in docs/comments).
- **Right-to-left, other scripts.** Not handled.
- **Accessibility as localisation of ability.** WCAG 2.2 AA is a stated NFR; portal usable at 360px.

## Inconsistencies

1. **Stale docs.** `docs/modules/ui.md` still describes the old design (indigo primary, Geist Sans/Mono, `--radius` 0.625rem, shadows xs-xl, `ring-[3px] ring-ring/50`); it contradicts DESIGN.md and the code. `packages/ui/src/lib/status.ts` header comment still mentions emerald/rose/sky/indigo.
2. **Legacy shadcn utilities dominate Datum tokens.** `text-muted-foreground` x550, `text-xs` x437, `text-sm` x166, `text-destructive` x76, `text-foreground` x59, `bg-muted` x34, `bg-card` x13 versus Datum-native `text-meta` x309, `text-dense` x264, `text-2xs` x164, `text-section` x33, `text-title` x14. They render correctly because the alias layer maps them, but a new reader sees two vocabularies.
3. **Residual soft-corner classes.** 73 occurrences of `rounded-md|lg|xl|full` (flattened to 2-4px by theme tokens) in `record-receipt-sheet`, `event-invoicing`, `invoice-composer`, `invoice-view`, `bill-form`, `audit-timeline`, `ops-login-form`, `rule-workbench`, `payables-table`, `page-skeletons`, `approval-timeline`, `specimens`, `outbox-view`.
4. **Skeletons are off-system.** `web/components/page-skeletons.tsx` hard-codes `h-11` rows, `bg-muted/60`, `rounded-md` and a `KpiRowSkeleton` of identical tiles; it ignores `--row-h` density.
5. **Deprecated components still in use.** `StatStrip` and `KpiCard` remain for bills, payables, invoices, receipts, `/tax/tds`, procurement (DESIGN.md 15 acknowledges this).
6. **Pattern drift in forms.** Login/code forms render errors as `text-xs font-medium text-critical` instead of `FormMessage` with the diamond glyph and use a plain `Label`; `save-bar.tsx` uses `text-sm text-muted-foreground`; portal header uses `text-xs`.
7. **Duplicate or dead variants.** Button `success` equals `ink`; `Avatar.avatarTint` is a no-op; `Card` is an alias of `Section`; `--animate-live-pulse` duplicates `--animate-blink`.
8. **Print and email use a different visual language.** `packages/pdf/src/styles.ts`: Inter, slate palette (`#0F172A #334155 #64748B #E2E8F0`), indigo default accent `#4F46E5`, 8-10px radii, pill badges, linear-gradient hero and topbar, `#047857` / `#BE123C` for pos/neg, 8.3pt body. Email layout (`layout.ts`): Tailwind-grey palette, 14px radius, light-only (no dark mode), 600px table layout. Tenant brand-colour validators use indigo example values. This is a documented known gap but is a different brand expression from the app.
9. **Hard-coded hex outside `globals.css`.** `global-error.tsx` (intentional, CSS-failure fallback), `layout.tsx` themeColor, `outbox-view.tsx` WhatsApp colours (`#075e54 #efeae2 #0b141a #202c33 #182229`), PDF and email layers.
10. **No i18n mechanism.** All copy is inline English; Hindi is P2. Adding a locale means touching hundreds of components.
11. **Navigation gaps.** No mobile bottom navigation (sidebar-as-sheet only); `/design` specimen is gated off in production (`designRouteEnabled`).
12. **Estimate grid gaps.** No M/N/R diff gutter, formula bar or fill handle; changed cells are not tinted (no per-cell baseline). Document viewer is an HTML stand-in without extraction overlays. Portal does not yet show "what changed since v(n-1)" for quotation versions.
13. **Contrast is partly accepted.** Text-input border softer than 3:1 against canvas is intentionally accepted; only about 40 pairs per theme are tested; signal orange vs critical red is flagged as a protan/deutan risk (mitigated by shape + text).
14. **Typography.** Archivo at 12-13px is narrower than Inter; long-session legibility for accountants is unvalidated (comfortable density is the mitigation).
15. **Component docs split.** API docs in `docs/modules/ui.md` (stale) and `docs/modules/web-shell.md` (fresh) and DESIGN.md (fresh); no Storybook, the `/design` page is the only specimen.
16. **Large files.** `specimens.tsx` 1410 lines, `grid.tsx` 1092, `estimate-workspace.tsx` 1191, `data-table.tsx` 705, `money-strip.tsx` 625, `sidebar.tsx` 609; these are cohesive but costly to lift.

## Module inventory

| id | category | paths | reuse | maturity | coupling | effort |
|---|---|---|---|---|---|---|
| datum-design-tokens | design-tokens-theme | apps/web/src/app/globals.css, docs/DESIGN.md | 5 | 5 | low | M |
| theme-switching-light-dark | design-tokens-theme | packages/ui/src/components/theme-provider.tsx, apps/web/src/components/providers.tsx, apps/web/src/components/shell/theme-toggle.tsx, apps/web/src/app/layout.tsx | 5 | 4 | low | S |
| type-system-archivo-plex | design-tokens-theme | apps/web/src/app/fonts.ts, apps/web/src/app/globals.css | 4 | 4 | low | S |
| density-system | design-tokens-theme | packages/ui/src/components/density.tsx, apps/web/src/app/globals.css, apps/web/src/app/layout.tsx | 5 | 4 | low | S |
| motion-focus-a11y-css | design-tokens-theme | apps/web/src/app/globals.css | 4 | 4 | low | S |
| white-label-brand-theming | design-tokens-theme | apps/web/src/app/portal/[token]/_components/portal-view.tsx, packages/integrations/src/messaging/templates/layout.ts, packages/pdf/src/styles.ts, apps/web/src/lib/schemas.ts | 4 | 3 | medium | S |
| design-specimen-page | design-tokens-theme | apps/web/src/app/design | 5 | 4 | low | M |
| token-contrast-test | testing-qa | apps/web/test/tokens.test.ts | 5 | 4 | low | S |
| a11y-axe-e2e | testing-qa | apps/web/e2e/hardening.spec.ts, apps/web/e2e/support, apps/web/e2e/screenshots.ts | 4 | 4 | low | S |
| design-spec-and-review-process | dev-process-agents | docs/DESIGN.md, docs/modules | 5 | 4 | low | S |
| tailwind-merge-cn | ui-component | packages/ui/src/lib/utils.ts | 4 | 5 | low | S |
| ui-core-controls | ui-component | packages/ui/src/components/button.tsx, input.tsx, textarea.tsx, select.tsx, checkbox.tsx, switch.tsx, radio-group.tsx, label.tsx, toggle.tsx, toggle-group.tsx, badge.tsx, avatar.tsx, separator.tsx, progress.tsx, skeleton.tsx, tooltip.tsx | 5 | 5 | low | M |
| ui-overlays | ui-component | packages/ui/src/components/dialog.tsx, alert-dialog.tsx, sheet.tsx, drawer.tsx, popover.tsx, hover-card.tsx, dropdown-menu.tsx, context-menu.tsx | 5 | 5 | low | M |
| ui-navigation-primitives | ui-component | packages/ui/src/components/tabs.tsx, breadcrumb.tsx, pagination.tsx, accordion.tsx, collapsible.tsx, scroll-area.tsx, apps/web/src/components/nav-tabs.tsx | 5 | 4 | low | S |
| sidebar-primitive | ui-component | packages/ui/src/components/sidebar.tsx, packages/ui/src/hooks/use-mobile.ts, packages/ui/src/lib/constants.ts | 5 | 5 | low | S |
| link-abstraction-seam | ui-component | packages/ui/src/components/link.tsx, apps/web/src/components/providers.tsx | 5 | 4 | low | S |
| status-glyph-grammar | ui-component | packages/ui/src/components/glyph.tsx, status-badge.tsx, badge.tsx, packages/ui/src/lib/status.ts | 4 | 5 | medium | S |
| data-table | ui-component | packages/ui/src/components/data-table.tsx, data-table-parts.tsx, table.tsx, apps/web/src/lib/csv.ts, packages/ui/test/csv.test.ts | 5 | 5 | low | M |
| diff-table | ui-component | packages/ui/src/components/diff-table.tsx | 4 | 3 | medium | S |
| consequence-approval-dialogs | ui-component | packages/ui/src/components/consequence.tsx, confirm-approve.tsx, reason-dialog.tsx | 4 | 4 | medium | M |
| empty-error-loading-states | ui-component | packages/ui/src/components/empty-state.tsx, inline-alert.tsx, skeleton.tsx, apps/web/src/components/status-screens.tsx, icon-empty-state.tsx, page-skeletons.tsx, apps/web/src/app/global-error.tsx | 5 | 4 | low | S |
| toast-feedback | ui-component | packages/ui/src/components/sonner.tsx, apps/web/src/app/globals.css | 5 | 4 | low | S |
| command-palette | ui-component | packages/ui/src/components/command.tsx, apps/web/src/components/shell/command-palette.tsx | 4 | 4 | medium | M |
| timeline-stepper | ui-component | packages/ui/src/components/timeline.tsx, stepper.tsx, apps/web/src/components/audit-timeline.tsx, apps/web/src/components/portal/approval-timeline.tsx | 4 | 4 | medium | S |
| small-utility-components | ui-component | packages/ui/src/components/copy-button.tsx, relative-time.tsx, avatar-stack.tsx, description-list.tsx, metric-delta.tsx, kbd.tsx, packages/ui/src/hooks/use-platform.ts | 4 | 4 | low | S |
| money-components | ui-component | packages/ui/src/components/money.tsx, money-strip.tsx, tax-trace.tsx, packages/ui/src/lib/trace.ts | 3 | 4 | high | M |
| kanban-board | ui-component | apps/web/src/app/(app)/pipeline/_components/pipeline-board.tsx | 3 | 3 | high | M |
| spreadsheet-grid-editor | ui-component | apps/web/src/app/(app)/estimates/[id]/_components/grid.tsx, cells.tsx, editor-store.ts, tsv.ts | 3 | 3 | high | L |
| form-kit-rhf-zod | forms-validation | packages/ui/src/components/form.tsx, label.tsx, input.tsx, validation-list.tsx, packages/ui/src/lib/validation.ts, apps/web/src/components/save-bar.tsx | 5 | 4 | low | M |
| specialised-inputs | forms-validation | packages/ui/src/components/money-input.tsx, input-otp.tsx, date-picker.tsx, calendar.tsx, file-dropzone.tsx, masked-field.tsx | 4 | 4 | medium | M |
| readout-instruments | analytics-reporting | packages/ui/src/components/readout.tsx, meter.tsx, metric-delta.tsx, kpi-card.tsx | 5 | 4 | low | M |
| chart-panel-kit | analytics-reporting | packages/ui/src/components/chart.tsx, apps/web/src/app/globals.css | 5 | 4 | low | M |
| finance-charts | analytics-reporting | apps/web/src/components/charts.tsx | 2 | 4 | high | M |
| page-structure-primitives | layout-page-template | packages/ui/src/components/section.tsx, page-header.tsx, description-list.tsx, card.tsx, apps/web/src/components/layout.tsx | 5 | 4 | low | S |
| onboarding-wizard | layout-page-template | apps/web/src/app/onboarding/_components/onboarding-wizard.tsx, steps.ts, setup-checklist-card.tsx | 3 | 3 | high | M |
| client-portal-template | layout-page-template | apps/web/src/app/portal/layout.tsx, apps/web/src/app/portal/[token], apps/web/src/components/portal | 4 | 4 | high | M |
| app-shell-datum | app-shell-desktop-mobile | apps/web/src/components/shell/app-shell.tsx, app-sidebar.tsx, top-bar.tsx, tenant-switcher.tsx, user-menu.tsx, notifications-popover.tsx, quick-action-dialogs.tsx, apps/web/src/components/brand.tsx | 4 | 4 | medium | M |
| keyboard-shortcut-system | app-shell-desktop-mobile | apps/web/src/components/shell/shell-provider.tsx, shortcuts-dialog.tsx, packages/ui/src/components/kbd.tsx | 4 | 4 | medium | S |
| nav-model-capability-gating | app-shell-desktop-mobile | apps/web/src/lib/nav.ts, apps/web/src/lib/permissions.ts | 4 | 4 | medium | S |
| auth-screens | auth-identity | apps/web/src/app/login, apps/web/src/app/ops/login | 4 | 4 | medium | M |
| document-frame-viewer | documents-pdf-export | apps/web/src/app/(app)/estimates/_components/doc-frame.tsx, apps/web/src/components/document-viewer.tsx, apps/web/src/components/bill-paper.tsx | 3 | 3 | medium | S |
| pdf-document-system | documents-pdf-export | packages/pdf/src | 4 | 4 | medium | M |
| email-template-layout | messaging-notifications | packages/integrations/src/messaging/templates/layout.ts, registry.ts, format.ts | 4 | 4 | low | S |
| india-locale-formatting | other | packages/ui/src/lib/format.ts, apps/web/src/lib/india.ts, packages/ui/test/format.test.ts | 5 | 5 | low | S |

## Module notes

**datum-design-tokens.** The crown jewel: one 752-line CSS file holds light and dark tokens, the shadcn alias contract, the Tailwind v4 `@theme inline` map, type utilities, motion, forced-colors, print and reduced-motion rules. Port it as `foundry/tokens/datum.css` and expose three knobs: the signal hue (`--signal` family plus `--on-signal`), the font stack, and the radius pair. Everything else should stay fixed. Keep the stepped-dark approach and the washes. Evidence: DESIGN.md (577 lines) matches the code, contrast test, axe e2e. Caveat: a Foundry-wide "Datum" will want a documented way to re-hue the viz palette (it is validated for the blue/gold/pink set).

**theme-switching-light-dark.** next-themes with a class strategy plus the `.theme-light` / `.dark` force wrappers is small and robust (SSR-safe, CSP nonce, `disableTransitionOnChange`). Lift together with the `themeColor` viewport entries. Parameterize the two canvas colours for `themeColor`.

**type-system-archivo-plex.** Archivo's width axis as five voices is the distinctive typographic move. Lift `fonts.ts` and the `lbl/fig/ledger/display/num/font-id` utilities. Parameterize family names and file paths; keep the latin-ext face for the rupee sign, or swap for the target currency's glyph range. Weakness: no tested fallback metrics (`adjustFontFallback: false`).

**density-system.** Three modes via `data-density` on any element, three variables, one pre-paint inline script and a `useDensity` hook. It is what lets one component serve both the portal and the estimate grid. Parameterize the localStorage key (`manch-density`) and defaults per region.

**motion-focus-a11y-css.** Exactly the interaction constants (90/160/240ms, snap easing, no overshoot), the 2px focus ring fix for Tailwind v4, forced-colors and print blocks. Small but easy to forget in a new app; ship it inside the token file.

**white-label-brand-theming.** Three separate implementations of "tenant accent": CSS variable in the portal, `accent` plus `tint/shade/contrastText` in the email and PDF layers, and a hex regex in schemas. Foundry should unify them into one `brandTokens(accent)` helper that outputs CSS variables, email-safe inline colours and a validated input type. Currently the email/PDF default is indigo, which contradicts the app's orange identity.

**design-specimen-page.** `/design` renders every component in light and dark side by side from a section registry; it is the living spec and doubles as the screenshot target (e2e `screenshots.ts` covers 1440x900 and 390x844). The pattern (a section manifest plus specimens) is highly reusable; the content is evntx specific. Gate it behind an env flag as done here.

**token-contrast-test.** Parses the CSS file as text, resolves token pairs and asserts WCAG ratios, so contrast regressions fail CI without a browser. Lift as is; parameterize the file path and the pair table.

**a11y-axe-e2e.** `@axe-core/playwright` against 8 representative routes (login, home, event, estimate, bill review, receivables, GST, portal). Pattern is reusable; routes and auth fixtures are app-specific.

**design-spec-and-review-process.** The anti-slop never/instead table, principles, status grammar, code examples, review checklist and a "known gaps" section make DESIGN.md an agent-friendly rulebook. Foundry should adopt this document structure for every app and ship the grep-based checklist as a lint script. Fix: keep `docs/modules/ui.md`-style API docs generated from code to avoid the stale-doc problem seen here.

**tailwind-merge-cn.** `cn()` extended so `text-dense`, `text-meta`, `lbl*` and the custom sizes merge correctly with Tailwind's built-ins. Required for any app using custom type utilities; parameterize the custom class list.

**ui-core-controls / ui-overlays / ui-navigation-primitives.** The shadcn new-york set re-skinned to Datum (2px radii, ink focus rings, signal primary with ink label, inverse tooltips, 4px overlays). These are the lowest-risk, highest-reuse files in the repo: unified `radix-ui` package, cva variants, no app imports. Port as a package `@foundry/ui`; the only parameterization is the token file. Button `loading`, `asChild` and input mobile sizing are the notable additions over stock shadcn.

**sidebar-primitive.** shadcn sidebar adapted (cookie state, Ctrl/Cmd+B, `collapsible=icon`, rail, flyouts when collapsed, mobile sheet). Lift with `use-mobile` and the cookie constant. Parameterize widths (14.5rem / 3.5rem / 18rem).

**link-abstraction-seam.** `LinkProvider` / `AppLink` / `useNavigate` let the UI package stay framework-agnostic; the app injects `next/link`. This is the pattern that makes the UI package portable to Vite or React Native Web; keep it mandatory in Foundry.

**status-glyph-grammar.** The 7-shape glyph set plus the word-first status contract is portable; `LIFECYCLES` (12 event-finance kinds) is domain data and should become a registry the app supplies. Keep `statusDef`'s graceful degradation for unknown values.

**data-table.** The best single component: sort, search, facets, column visibility, density, selection with bulk bar, pagination, mobile cards, CSV export with BOM and formula-injection escape, sticky header, skeletons. 705 lines plus 470 lines of parts. Risk: tightly specified to TanStack Table v8; the CSV helper lives in `apps/web/src/lib/csv.ts` and `ui` has its own test, consolidate them.

**diff-table.** Version-comparison table (v2 -> v3) with N/M/R gutter letters and strike-through; works for any versioned document (quotes, policies, price lists). Maturity 3: the estimate grid does not yet use it for per-cell baselines.

**consequence-approval-dialogs.** The maker-checker interaction: list consequences, restate the amount on the primary, require ack or a reason, keep the dialog open on server error, Ctrl/Cmd+Enter. Domain-neutral enough for any approval flow (refunds, publishing, deletions). Parameterize copy slots and the tone map.

**empty-error-loading-states.** Left-aligned empty states with drawn glyphs, `StatusScreen`, inline alerts and the CSS-free `global-error.tsx`. Replace `page-skeletons.tsx` with density-aware skeletons when lifting (see Inconsistencies 4).

**toast-feedback.** Sonner themed as an inverse toast with draining bar, bottom-left stack, offset by sidebar width and lifted above sticky footers. The CSS offsets depend on the sidebar variable names and `data-sticky-footer`.

**command-palette.** Two layers: a generic `Command` (cmdk) skin and a 484-line app palette with scope chips, match highlight and preview pane. Lift the generic layer plus a provider interface for sources (pages, actions, records, settings); the preview pane and latency footer are optional.

**timeline-stepper.** Rule-and-square steppers and timelines; the horizontal track with a CURRENT tag is distinctive. Audit and approval timelines carry domain data but the visual skeleton is reusable.

**small-utility-components.** Copy button, relative time, avatar stack, description list, metric delta, keycaps. Trivial and generic.

**money-components.** `Money` is generic apart from INR; `MoneyStrip` (625 lines, seven numbers) and `TaxTrace` are event-finance specific. Keep `Money` in the core and the rest as a "ledger" optional pack.

**kanban-board.** dnd-kit pointer and keyboard sensors with a drag overlay and a list/board toggle, domain-bound (stages, move action, brief dialogs). Extract a generic `Board<TStage, TItem>` shell and keep the card body app-specific.

**spreadsheet-grid-editor.** Virtualised, density-sized, zustand-backed line editor with TSV paste and issue highlighting. Strong interaction design but coupled to `computeEstimate`; effort L to make generic. Missing formula bar and fill handle.

**form-kit-rhf-zod.** RHF + Zod resolver wrappers with the diamond-glyph message and optional markers, plus the validation list and the sticky save bar. Fix the login forms to use it before lifting as the canonical pattern.

**specialised-inputs.** Money (paise), 6-digit OTP, ISO-string date picker with Monday start, file dropzone (20MB, camera capture), masked field with time-boxed reveal. Mostly generic; INR and PAN specifics are the parameters.

**readout-instruments.** `Readout`/`ReadoutStrip` (the "numbers are heroes" lead strip), sparkline, gauge, micro-bars, split bar and segment meter. Pure SVG/CSS, container-query responsive, `role=meter`. Ideal dashboard primitives for any app; see `shots/02`.

**chart-panel-kit.** Recharts wrapper with Chart | Table toggle (accessible twin), legend-to-readout bridge, validated 8-colour categorical and 4-step sequential palettes, flat bars with 2px radius, no animation. Parameterize the series colour slots; keep the table twin mandatory. See `shots/04`.

**finance-charts.** Four domain charts (ageing, cash flow with cumulative net line, pipeline, funnel). Useful as worked examples of the chart kit; not reusable as is.

**page-structure-primitives.** `Section` (datum rule, mono index doubling as a digit hotkey), `PageHeader` with a crumb sink to the top bar, `DescriptionList`, `DetailGrid`, `Stack`. These define the look and rhythm of every page; lift together with the tokens.

**onboarding-wizard.** Six-step wizard pattern (heading focus on step change, setup progress strip) with domain steps. Reuse the shell, rewrite the steps.

**client-portal-template.** Tenant-branded, tokenised external page: sticky decision bar with safe-area padding, consequences list, tabs, privacy banner, link-state screens. The best "external user on a phone" template in the repo; coupling is high because content is estimate/PO/invoice specific. Parameterize document slot, decision actions and brand variable.

**app-shell-datum.** Skip link, sidebar, 48px top bar, palette, shortcuts, quick actions, tenant switcher, user menu, notifications. Several parts are domain-bound (GSTIN switcher, FY readout, setup progress); keep the skeleton and replace them with slots.

**keyboard-shortcut-system.** Hotkey engine with typing-target and overlay guards, "G then letter" sequences with a hint toast, numbered-section jumps, a self-documenting shortcuts dialog derived from the nav model. Small and valuable.

**nav-model-capability-gating.** A declarative NAV tree with capability keys, `filterNav`, `isActivePath`, shortcut letters and quick actions that feeds the sidebar, palette, breadcrumbs and shortcuts dialog from one source. Strong pattern; capability names are domain specific.

**auth-screens.** Split-screen login (brand/claims left, form right), OTP code form with auto-submit, passkey button, MFA enrol/verify pages. Parameterize copy and the money-chain track.

**document-frame-viewer.** Sandboxed A4 iframe (CSP `script-src 'none'`) scaled to its column. Useful for previewing generated documents; the bill viewer is a stand-in.

**pdf-document-system.** Server-rendered React-to-HTML-to-PDF documents with a shared stylesheet, letterhead, party blocks, totals and signatures. Visual language differs from the app (Inter, slate, indigo accent, pills); unify tokens when lifting. Overlaps the platform lens.

**email-template-layout.** Table-based tenant-branded email with typed content blocks (p, kv, amount, cta, code, quote, note, table, link), DPDP footer, plain-text alternative and contrast-safe button text. Light-only. Highly reusable as a transactional email kit.

**india-locale-formatting.** Lakh/crore grouping, compact L/Cr, words, paise parsing, bps, FY helpers, masked PAN, date styles, relative time. 404 lines with a 212-line test file; the most battle-tested pure function set in the UI package. Generalize into a locale registry (en-IN default) when lifting.

## Coverage

Coverage check (`git -C /home/user/evntx ls-files | cut -d/ -f1-3 | sort | uniq -c | sort -rn | head -60`) re-run at the end. Top directories by file count and how they are treated:

| Directory | Files | Treatment |
|---|---|---|
| `apps/web/src` | 420 | Surveyed: `app/globals.css`, `fonts.ts`, `layout.tsx`, `login`, `portal`, `onboarding`, `design`, dashboard, pipeline, estimates grid and doc-frame, settings layout, `components/shell/*`, `components/*.tsx`, `lib/nav.ts`, `lib/india.ts`, `lib/schemas.ts`. Remaining feature pages (bills, invoices, payables, payouts, procurement, reports, tax, vendors, clients, sync, ops, dev) were sampled through shared components and greps (class counts), not read page by page; they consume the surveyed primitives. |
| `packages/ui/src` | 82 | Fully inventoried (73 components, 6 lib, 2 hooks, index). |
| `packages/ui/test` | 3 | Read (format, status/trace, csv tests); used as maturity evidence. |
| `apps/web/e2e` | 37 | Surveyed as evidence: axe checks in `hardening.spec.ts`, screenshot scripts; domain specs not read. |
| `apps/web/test` | 7 | `tokens.test.ts` read; others not (non-visual). |
| `packages/pdf/src` | 16 | Read `styles.ts`, `components.tsx` header, `fonts.ts`; listed documents. |
| `packages/integrations/src` | 53 | Read the email layout, template registry and WhatsApp format only; the connectors (Tally, Zoho, payments, WhatsApp, email providers) are out of lens (platform lens). |
| `packages/core/src` (194) and `packages/core/test` (38) | 232 | Out of lens: domain services, estimating engine, approvals, GST/TDS logic. Only the client-safe estimating import used by the grid was noted. |
| `packages/domain/tax` (42), `money` (14), `ledger` (11) | 67 | Out of lens: pure domain calculation packages (the UI format helpers mirror them). |
| `packages/db` (src 31, migrations 31, sql 10, test 4) | 76 | Out of lens: schema, migrations, SQL. |
| `apps/worker` (13+4), `apps/bridge` (7) | 24 | Out of lens: background jobs and a connector bridge; no UI. |
| `docs` (DESIGN, PRD, ARCHITECTURE, DEMO, DEPLOY, RETENTION, SECURITY, TRACEABILITY, `modules/*`, `tasks/*`) | about 45 | Read DESIGN.md, `modules/ui.md`, `modules/web-shell.md`, PRD sections on UX and NFR; the rest skipped as non-visual. |
| `scripts`, `.github`, root configs (`turbo.json`, `pnpm-workspace.yaml`, `tsconfig.base.json`, `package.json`) | about 10 | Glanced at for stack versions only. |
| `pnpm-lock.yaml` | 1 | Skipped (lockfile). |

Method notes: components were read from source; visual claims were verified by running a scratch copy of the repo (git archive snapshot, dependencies installed in the session scratchpad, `next dev` with the design route enabled) and capturing six screenshots, then stopping the server. evntx itself was not modified. No secrets were found in the files read (environment variable names appeared only in dev-server warnings; no values were read or recorded). No `CLAUDE.md`, `AGENTS.md` or similar agent-instruction files exist in the repo. The orientation hint missed `apps/bridge` and `packages/domain/{tax,money,ledger}`, which are listed above.
