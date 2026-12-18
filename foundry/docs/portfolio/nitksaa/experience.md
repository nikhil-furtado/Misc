# nitksaa - experience survey (Foundry portfolio)

Surveyed read-only from `/home/user/nitksaa` (NITKAA Operations, package `nitkaa-ops`, the NITK Surathkal Alumni Association operations tool; 649 tracked files, 205 .tsx files, 162 under `src/components`). Lens: EXPERIENCE (visual and interaction layer). Module data in the inventory is generated from the same source as `experience.json`. Paths below are relative to the repo root unless they start with `shots/`.

Screenshots (rendered from a copy of the repo with a local Postgres, `AUTH_DISABLED` and demo data): `shots/01-public-submit-mobile.png`, `shots/02-public-confirmation-phone-only-mobile.png`, `shots/03-internal-dashboard-desktop.png`, `shots/04-internal-queue-review-desktop.png`, `shots/05-internal-settings-flags-desktop.png`, `shots/06-internal-command-palette-desktop.png`.

## Design language

**Restrained, one-accent operations tool with a second, deliberately large mode for the public.** A sober blue brand (hue 258) on a cool neutral ramp (hue 250-255), semantic state colours each with a soft ground and a border, hairline borders, tinted shadows, small radii (mostly 0.5 to 0.75rem), Inter, lucide line icons. Nothing decorative: no gradients, no illustrations, no imagery, no brand assets beyond a 'NA' monogram tile.

Two density modes share one component set:
- **Internal (staff)**: 14px body (13px tables, 12px captions), `h-8` to `h-10` controls, keyboard-first, sidebar rail, command palette, dense three-pane review desk. WCAG 2.2 AA best effort, 18 screens scanned, 0 axe violations after the D21 fix.
- **Public (alumni aged 45 to 80)**: `.public-surface` at 18px / 1.6, 44px or taller targets, single column `max-w-[42rem]`, works with JS off, no account, password, CAPTCHA or time limit; WCAG 2.2 AA is a hard bar and was measured (12/12 surfaces 0 axe violations, worst contrast 5.73:1, smallest target 249x51 px).

Principles that show up repeatedly: colour is never the sole carrier; every shortcut has a visible alternative; state lives in the URL; destructive actions name their target; honest empty and unmeasured states; calm failure copy that says what happened and what to do; no hover-only or drag-only interaction on public pages.

Visual weight is carried by the brand-soft ground (selected rows, active nav, the two headline tiles), a 3px warning left rail for paused flags, and a bold tabular reference number on receipts. Evidence: ![public submit on a Pixel 5](shots/01-public-submit-mobile.png) ![internal dashboard](shots/03-internal-dashboard-desktop.png)

## Tokens

Source: `src/app/globals.css` (219 lines), colour block lines 11-59 inside one `@theme` block. The oklch values are copied from the file; the sRGB hex values and every contrast ratio below were recomputed by me with an oklch-to-sRGB script (WCAG 2.x relative luminance) and agree with the 5.07 / 4.68 / 5.73 / 4.60 / 4.68 figures in `docs/ACCESSIBILITY.md`. Hex is an approximation for design tools, the oklch is the source of truth.

### Colour (27 declared plus the neutral ramp)

| Token (`--color-*`) | oklch | sRGB hex | Role | Measured contrast |
|---|---|---|---|---|
| `canvas` | `oklch(0.985 0.002 250)` | `#F9FAFB` | Page ground (body background) | ink on canvas 16.74 |
| `surface` | `oklch(1 0 0)` | `#FFFFFF` | Cards, inputs, dialogs | ink on surface 17.49 |
| `surface-muted` | `oklch(0.972 0.003 250)` | `#F4F6F8` | Table heads, quiet panels | ink-muted on it 6.13, ink-subtle on it 4.68 |
| `surface-sunken` | `oklch(0.955 0.004 250)` | `#EEF0F3` | Skeleton blocks, wells | ink-subtle on it 4.44 (below 4.5, large or decorative use only) |
| `line` | `oklch(0.912 0.005 250)` | `#DFE2E5` | Hairlines, card borders | 1.30 on surface (decorative) |
| `line-strong` | `oklch(0.845 0.008 250)` | `#C8CDD1` | Input and checkbox borders | 1.60 on surface, 1.53 on canvas (fails 3:1 non-text) |
| `ink` | `oklch(0.215 0.014 255)` | `#151A20` | Primary text | 17.49 on surface |
| `ink-muted` | `oklch(0.475 0.012 255)` | `#585D63` | Secondary text | 6.64 on surface, 6.36 on canvas |
| `ink-subtle` | `oklch(0.54 0.011 255)` | `#6A6F75` | Tertiary text, placeholders (was 0.605, fixed) | 5.07 on surface, 4.85 on canvas, 4.68 on surface-muted |
| `ink-inverse` | `oklch(0.99 0 0)` | `#FCFCFC` | Text on brand, danger, success, warning fills | 7.62 on brand, 5.83 on danger, 5.08 on success, 5.74 on warning |
| `brand` | `oklch(0.44 0.108 258)` | `#29528D` | Primary action, focus ring, links, wordmark tile | 7.82 on surface |
| `brand-hover` | `oklch(0.385 0.112 258)` | `#18427E` | Primary hover |  |
| `brand-soft` | `oklch(0.955 0.019 258)` | `#E8F1FD` | Selected row, active nav ground, headline tiles | brand on it 6.86 |
| `brand-border` | `oklch(0.878 0.038 258)` | `#C8D8F0` | Borders on brand-soft |  |
| `brand-ink` | `oklch(0.34 0.104 258)` | `#10366C` | Text on brand-soft, ::selection | 10.44 on brand-soft, 11.89 on surface |
| `accent` | `oklch(0.62 0.148 42)` | `#CE6336` | Defined, 0 usages | 3.84 on surface (fails 4.5 for text) |
| `accent-soft` | `oklch(0.962 0.028 55)` | `#FFEEE1` | Defined, 0 usages |  |
| `success` | `oklch(0.52 0.118 155)` | `#1B7C4A` | Success text and fill | 5.21 on surface; 4.68 on success-soft |
| `success-soft` | `oklch(0.958 0.035 155)` | `#E0F9E7` | Success ground |  |
| `success-border` | `oklch(0.862 0.062 155)` | `#B2DEC0` | Success border |  |
| `warning` | `oklch(0.51 0.11 68)` | `#8F5805` | Warning text and fill (was oklch(0.605 0.128 68) #B37111 at 3.55:1, fixed as D21) | 5.89 on surface; 5.23 on warning-soft |
| `warning-soft` | `oklch(0.965 0.045 78)` | `#FFF0D2` | Warning ground |  |
| `warning-border` | `oklch(0.875 0.075 78)` | `#F1D09E` | Warning border, left rail on paused flags |  |
| `danger` | `oklch(0.522 0.176 26)` | `#B92F2E` | Errors, destructive actions | 5.98 on surface, 5.73 on canvas; 5.25 on danger-soft |
| `danger-soft` | `oklch(0.962 0.026 26)` | `#FFECE9` | Error ground |  |
| `danger-border` | `oklch(0.882 0.052 26)` | `#F9CCC6` | Error border |  |
| `info` | `oklch(0.53 0.115 240)` | `#1473A7` | Informational | 5.20 on surface; 4.60 on info-soft (thin margin, do not lighten) |
| `info-soft` | `oklch(0.958 0.028 240)` | `#E1F4FF` | Info ground |  |
| `info-border` | `oklch(0.868 0.055 240)` | `#B4D9F5` | Info border |  |

Not tokenised (hard-coded exceptions): dialog overlay `bg-[oklch(0.215_0.014_255_/_0.45)] backdrop-blur-[2px]` in `src/components/ui/dialog.tsx`; the email layout hex palette (below). No chart-series tokens, no `scrim`, no dark set.

Email palette in `src/lib/email/templates/layout.ts` (separate from the tokens): INK `#14181F` (17.79 on white), INK_MUTED `#4A5261` (7.86), LINK `#0B4F9E` (8.00), LINE `#D7DCE3`, PANEL `#F4F6F9`, PAGE `#EEF1F5`. LINK drifts from brand `#29528D`.

### Typography

| Token / rule | Value | Notes |
|---|---|---|
| `--font-sans` | `var(--font-inter), ui-sans-serif, system-ui, -apple-system, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif` | Inter from `next/font/google`: subsets `latin`, `display: 'swap'`, `variable: '--font-inter'` |
| `--font-mono` | `ui-monospace, 'SF Mono', SFMono-Regular, Menlo, Consolas, monospace` | References and digests (25 uses of `font-mono`) |
| Body (internal) | 0.875rem / 1.5, antialiased, `bg-canvas text-ink` | Measured live: 14px body, 21px line |
| Body (`.public-surface`) | 1.125rem / 1.6 | Measured live: 18px, 28.8px line; inputs and buttons min-height 2.75rem |
| Page title | `text-lg` in `PageHeader`; public h1 28px / 32px | No heading scale tokens |
| Stat value | `text-2xl` + `.tnum` | Headline tile values |
| Card title | `text-[0.9375rem]` |  |
| Table / dense text | `text-[0.8125rem]` (13px) | 361 uses: the de-facto small size |
| Caption / badge | `text-[0.75rem]` (12px) 286 uses; `text-[0.6875rem]` (11px) 57 uses (nav group headings, kbd hints) | 11px is used for uppercase nav group headings and kbd hints |
| Receipt reference | `text-[2.25rem] sm:text-[2.75rem] tracking-[0.08em]`, tabular | `/submit/sent` |
| Weights | `font-medium` 230, `font-semibold` 133, `font-normal` 13, `font-bold` 4 |  |
| Arbitrary sizes in use | 0.8125 (361), 0.75 (286), 1.125 (112), 0.6875 (57), 0.9375 (26), 2 (12), 1.75 (12), 1.25 (5), 0.875 (3), 1.5 (2), 1.375 (2), 2.75 (1), 2.25 (1), 0.625 (1) rem | 14 distinct arbitrary values, no type scale |
| Tabular numbers | `.tnum { font-variant-numeric: tabular-nums }` | Mandated for every number by BUILD-CONVENTIONS |

### Radius

| Token | Value | Typical use (count) |
|---|---|---|
| `--radius-xs` | 0.25rem | Focus-ring corner, `rounded` (10) |
| `--radius-sm` | 0.375rem | `rounded-sm` (5) |
| `--radius-md` | 0.5rem | Buttons, inputs, `rounded-md` (43) |
| `--radius-lg` | 0.75rem | Cards, public inputs, `rounded-lg` (111) |
| `--radius-xl` | 1rem | Dialog content, `rounded-xl` (3) |
| `rounded-full` | 9999px | Badges, avatars (35) |

### Elevation

| Token | Value | Use (count) |
|---|---|---|
| `--shadow-xs` | `0 1px 2px 0 oklch(0.215 0.014 255 / 0.05)` | Cards (21) |
| `--shadow-sm` | `0 1px 3px 0 oklch(... / 0.08), 0 1px 2px -1px oklch(... / 0.06)` | Rare |
| `--shadow-md` | `0 4px 12px -2px oklch(... / 0.1), 0 2px 6px -2px oklch(... / 0.06)` | Popover, menus (2) |
| `--shadow-lg` | `0 12px 32px -8px oklch(... / 0.16), 0 4px 12px -4px oklch(... / 0.08)` | Dialog, palette (6) |

All shadows are tinted with the ink colour (`oklch(0.215 0.014 255)`), not pure black.

### Motion

| Token / rule | Value |
|---|---|
| `--animate-fade-in` | `fade-in 140ms ease-out` |
| `--animate-slide-up` | `slide-up 180ms cubic-bezier(0.22, 1, 0.36, 1)` (translateY 4px to 0), dialog content |
| Sidebar width | `transition` 150ms ease-out |
| Progress fill | `duration-300` |
| `prefers-reduced-motion: reduce` | animation and transition duration `0.01ms !important`, iteration count 1, `scroll-behavior: auto` |

### Spacing, breakpoints, layers, icons (not tokenised)

| Dimension | What the code does | Counts |
|---|---|---|
| Spacing | Tailwind default scale; page padding `px-6 py-6` (40 uses); `gap-2` (133); `space-y-1.5` (84) | No spacing tokens |
| Breakpoints | Tailwind defaults: `sm` 85, `lg` 85, `xl` 21, `2xl` 4, `md` 1 | `lg` is the shell breakpoint |
| Z-index | `z-50` (7), `z-10` (4), `z-20` (2), `z-30` (1) | No layer scale |
| Icon sizes | `size-4` (101), `size-3.5` (59), `size-3` (38), `size-5` (19) | lucide-react, 106 distinct icons; `TriangleAlert` and `AlertTriangle` are the same icon under two names |
| Layout widths | sidebar `w-60` / `w-[3.75rem]`; mobile drawer `w-[17rem] max-w-[85vw]`; topbar `h-12`; public column `max-w-[42rem]`; auth `max-w-[26rem]`; error `max-w-[28rem]`; content `max-w-3xl` (3), `5xl` (2), `6xl` (5) | Queue desk panes `lg:w-64` / `lg:w-[24rem]` / flex-1 |
| Touch / target sizes | Internal buttons h-8 / h-9 / h-10; NativeSelect h-11; public min 44-48px (Pixel 5 probe: min 44px, inputs 353x48) | Internal native checkbox 14x14 and Switch 36x20 are below 24px |

## Theming mechanism

**Tailwind v4 CSS-first.** `src/app/globals.css` starts with `@import 'tailwindcss'` and a single `@theme` block that declares `--color-*`, `--font-*`, `--radius-*`, `--shadow-*` and `--animate-*`; Tailwind generates the utilities (`bg-surface`, `text-ink-muted`, `border-line`, `text-danger`, `rounded-lg`, `shadow-xs`, `animate-slide-up`). PostCSS uses `@tailwindcss/postcss`; there is no `tailwind.config.js`. `cn()` in `src/lib/utils.ts` is `clsx` plus `tailwind-merge`; variants use `class-variance-authority`. `prettier-plugin-tailwindcss` sorts classes.

What is and is not themeable:
- Re-skinning is a one-file job: change the hue numbers and re-measure contrast (`tests/a11y/measure.ts`).
- **No runtime theming**: no CSS-variable overrides under a class or attribute, no `next-themes`, no `dark:` variants, no `color-scheme`. A dark mode would require a second block of the 27 colour variables under a selector (for example `:root[data-theme=dark]`) plus a scrim token, chart tokens and an email palette generated from tokens.
- Density is the only runtime switch: the `.public-surface` class (type size, min control height, label size). Sidebar collapse is persisted in the `nitkaa_sidebar` cookie and read in the server layout.
- Rules: `docs/BUILD-CONVENTIONS.md` forbids raw hex and Tailwind palette colours; the only exceptions found are the dialog overlay and the email layout.
- Font: `next/font/google` Inter exposes `--font-inter`, consumed by `--font-sans`.

## Component inventory

Primitives are in `src/components/ui/` (15 files, 1211 lines). Counts are grep call-site counts outside `ui/` unless stated.

| Component | File | Variants / API | Adoption | Notes |
|---|---|---|---|---|
| Button | `src/components/ui/button.tsx` | cva: variants primary, secondary, ghost, danger, danger-outline, success, link; sizes sm h-8, md h-9, lg h-10, public min-h-12, icon size-9, icon-sm size-8; `asChild`; default secondary/md, `type=button` | everywhere | No `loading` prop; 15 raw `<button>` bypass it |
| Badge | `ui/badge.tsx` | tones neutral, brand, success, warning, danger, info, solid; 0.75rem rounded-full | 95 | Tone registries live in lib |
| Card family | `ui/card.tsx` | Card, CardHeader, CardTitle (0.9375rem), CardDescription, CardContent, CardFooter | 42 |  |
| Checkbox | `ui/checkbox.tsx` | Radix, size-4, Check/Minus icons | 1 | 15 native checkboxes used instead |
| Dialog | `ui/dialog.tsx` | Radix; blurred overlay; max-w-lg rounded-xl animate-slide-up; Header, Body, Footer, `hideClose` | 35 | Also the mobile nav drawer |
| Disclosure | `ui/disclosure.tsx` | native `<details>`, rotating ChevronRight, closed by default | 31 | No-JS safe |
| DropdownMenu | `ui/dropdown-menu.tsx` | Item (tone danger), CheckboxItem, Label, Sub* | user menu, export menu, users panel |  |
| Alert | `ui/feedback.tsx` | tones neutral, info, success, warning, danger; role=alert for danger and warning, status otherwise | 155 | Replaces toasts |
| EmptyState | `ui/feedback.tsx` | icon, title, description, action | 35 |  |
| Skeleton | `ui/feedback.tsx` | `animate-pulse bg-surface-sunken` | 97 | 13 loading.tsx |
| Spinner | `ui/feedback.tsx` | icon spinner | 0 | Raw `Loader2` used 33 times |
| Field / FieldRow / useFieldProps | `ui/field.tsx` | id, label, hint, error (role=alert with warning glyph), required; aria-describedby wiring | 50 | 69 more through PublicField |
| Input / Textarea | `ui/input.tsx` | Input h-9, Textarea min-h-24, `invalid` maps to aria-invalid | Textarea 21 | 45 raw `<input` |
| Label | `ui/label.tsx` | Radix label |  |  |
| NativeSelect | `ui/select.tsx` | h-11 text-base native select | 83 | The Radix `Select` in the same file has 0 uses |
| Separator, Switch, Progress, Tooltip, Popover, Tabs | `ui/misc.tsx` | Switch h-5 w-9; Progress tones brand/success/warning/danger; Tooltip opens on focus too (delay 200); Popover w-72; Tabs wrapper unused | Progress 11, Switch 7, Popover 4, Tooltip 4, Tabs 0 |  |
| PageHeader, Stat, Section, DescriptionList | `ui/page.tsx` | PageHeader: full-width `border-b px-6 py-4` bar, truncating h1 `text-lg`, description, actions, children slot (tabs); Stat label/value/hint/tone with `.tnum text-2xl` | 41 / 69 / 30 |  |
| Table family | `ui/table.tsx` | Table, THead, TBody, TRow (interactive), TableWrap; text-[0.8125rem], px-3 py-2 | 34 | No sticky head or selection |
| AppShell + Sidebar | `components/app-shell/app-shell.tsx`, `sidebar.tsx` | collapsible rail, mobile Dialog drawer, cookie state, shortcuts, skip link, auth-disabled banner | 1 | Screenshots 03-06 |
| CommandPalette | `app-shell/command-palette.tsx` | ARIA combobox/listbox, ranked 0-6 | 1 | Screenshot 06 |
| ShortcutsDialog | `app-shell/shortcuts-dialog.tsx` | {keys, what, alsoAt} list | 1 |  |
| UserMenu / Wordmark / KillSwitchBadge | `app-shell/user-menu.tsx`, `wordmark.tsx`, `kill-switch-badge.tsx` | initials avatar + role/chapter badges; NA tile; Popover 'N features paused' | 1 each |  |
| PublicMasthead | `components/public/masthead.tsx` | NA size-10 tile, two-line name at 18px, not a link | 2 layouts |  |
| PublicField / PublicInput / PublicTextarea / PublicSelect | `public/field.tsx` | 18px semibold label, '(optional)' in words, h-12 rounded-lg inputs, error with TriangleAlert | 69 |  |
| SubmissionForm / ConsentCheckbox | `public/submission-form.tsx` | no-JS server-action form, 44px native consent | 1 | 541 lines |
| PhotoUpload | `public/photo-upload.tsx` | single button, previews, per-file status, 90s timeout, max 10 | 1 |  |
| StatusTimeline | `public/status-timeline.tsx` | 4-step stepper in words, aria-current=step | 1 |  |
| TokenProblem / IntakeUnavailable | `public/token-problem.tsx`, `intake-unavailable.tsx` | KeyRound failure card; static back-shortly page | few |  |
| AgeBadge, AuditTrail, ActionBar, QueueList, ReviewPane, FilterRail, Pager, QueueTabs | `components/queue/*` | see module notes | queue only | Pager x5, FilterRail x4, tabs x5 copies |
| Headline, Guardrails, QueueHealth, Deliverability, Spend, CoverageSummary, Switches | `components/dashboard/*` | Stat tiles and cards | dashboard only |  |
| CoverageGrid, GridKeyboard, ViewTabs, MeasureTabs | `components/coverage/*` | heat grid with roving tabindex | coverage only |  |
| ScorePanel (ThresholdScale), PairCompare, ContactCompare, DecisionBar | `components/merge-review/*` | evidence lists, threshold bar role=img | merge review only |  |
| FlagsPanel and CRUD panels | `components/settings/*` | warning left rail when off; Dialog CRUD | settings only |  |
| MappingScreen | `components/imports/mapping-screen.tsx` | CSV column mapping with samples | 1 |  |
| CopyLink / CopyUrl | `batches/copy-link.tsx`, `assets/copy-url.tsx` | clipboard + textarea + manual select fallback, aria-live | 2 |  |
| ExportMenu | `roster/export-menu.tsx` | DropdownMenu + consent Dialog | 1 |  |
| AutoRefresh | `campaigns\|enrichment\|imports/auto-refresh.tsx` | router.refresh every 5s while active | 3 copies |  |
| Toaster (sonner) | `src/app/layout.tsx` | bottom-right, richColors, closeButton, 0.8125rem | mounted, 0 `toast()` calls | Dead weight |
| Email layout | `src/lib/email/templates/layout.ts` | table-based 600px, block DSL | all mail | Own hex palette |

## Layouts and page templates

| Template | Where | Structure |
|---|---|---|
| Internal app shell | `src/app/(app)/layout.tsx` | Sidebar (w-60 / w-[3.75rem] rail, sticky h-svh) from `lg`; below `lg` a `h-12` topbar plus Dialog drawer `w-[17rem] max-w-[85vw]`; main `px-6 py-6`; content containers `max-w-3xl` (3), `5xl` (2), `6xl` (5) or full width |
| Three-pane review desk | `src/app/(app)/queue/queue-screen.tsx` | Filter rail `lg:w-64` \| list `lg:w-[24rem]` \| detail `flex-1`; stacks below `lg`, detail replaces list when selected; sticky bottom action bar |
| Dashboard | `src/app/(app)/dashboard/page.tsx`, `components/dashboard/*` | Two brand-soft headline tiles, guardrails table, then a grid of cards |
| Heat-grid page | `src/app/(app)/coverage/page.tsx` | Controls (ViewTabs, MeasureTabs) above a year by branch grid, with a cell-detail panel |
| Master-detail compare | `src/app/(app)/merge-review/[id]/page.tsx` | Score panel, evidence lists, pair-compare table, decision bar |
| Settings with link tabs | `src/app/(app)/settings/layout.tsx` | PageHeader with tabs (`-mb-4` overlap rule); panels are tables plus Dialog CRUD; narrower centred column than the dashboard |
| Users with tabs | `src/app/(app)/users/layout.tsx` | Users \| Roles matrix |
| Wizard-like import | `src/app/(app)/imports/new/page.tsx`, `imports/[id]/page.tsx` | Upload, then mapping screen with sample rows, then run report |
| Public column | `src/app/(public)/layout.tsx`, `src/app/b/[token]/layout.tsx` | `.public-surface`, skip link, PublicMasthead, `max-w-[42rem] px-5 sm:px-6`, reassurance footer; no loading.tsx |
| Auth column | `src/app/(auth)/layout.tsx` | Centred `max-w-[26rem]`, footer 0.75rem; Wordmark, h1 text-2xl |
| Error / not-found / forbidden | `src/app/error.tsx`, `not-found.tsx`, `(app)/forbidden/page.tsx` | `max-w-[28rem]` centred card; forbidden lists reachable destinations as link cards |
| Confirmation receipt | `src/app/(public)/submit/sent/page.tsx` | Huge tabular reference, three outcome variants, `none` variant a warning-soft box with border-2 |
| Status lookup | `src/app/(public)/status/page.tsx` | Outcome-coloured result panels and a StatusTimeline |
| Per-route skeleton | 13 `loading.tsx` under `src/app/(app)` | Skeleton blocks shaped like the final page |
| Email | `src/lib/email/templates/layout.ts` | Table-based 600px, block DSL, 18px body |


Templates that do not exist in the repo and would have to be built for Foundry: marketing landing, pricing, FAQ, testimonial strip, billing or account pages, onboarding wizard, kanban board, calendar, chart dashboard (real charts), settings form with sections and save bar, bottom-navigation mobile shell.

## UX patterns

- **URL as state.** Tabs, filters, sort, page and selected row are links or a plain GET form, so every view is an address and works without JS (`filter-rail.tsx`, `queue-tabs.tsx`, `roster-table.tsx` sort links).
- **Server actions with an explicit result.** `ActionResult<T>` (`src/server/actions/types.ts`) and the per-feature `useAction()` hook give pending, failure, notice and field-level errors; forms use `useActionState` and work with JS off.
- **Refusal before round trip.** Dialogs validate and refuse client-side with the same wording and a `field` pointer, then the server re-checks (`queue/action-bar.tsx`).
- **Irreversible action ladder.** Dialog names the recipient and reference and states 'This cannot be unsent'; large sends require typing the count (`campaigns/send-controls.tsx`); enrichment re-costs on open and posts `confirmedRecords` back (`enrichment/confirm-start.tsx`); settings flags confirm only when turning something ON.
- **Disabled and told why.** Controls that cannot run say so in words; the kill-switch badge lists what is paused and what each switch does when off.
- **Keyboard first, never keyboard only.** Ctrl/Cmd+K palette, `/` search, `?` shortcuts, Ctrl/Cmd+B sidebar, a/r/i/p in the queue with `aria-keyshortcuts` and a visible hint strip; every shortcut has an `alsoAt` visible control; handlers ignore keys while typing.
- **Roving tabindex grid.** The coverage heat grid is one tab stop with arrows, Home/End, PageUp/PageDown (`coverage/grid-keyboard.tsx`).
- **Honest empties and a third state.** `·` no records, `—` nobody identified, `?` no registrar figure; guardrails show within, breached or unmeasured instead of a fake zero (`dashboard/guardrails.tsx`).
- **Colour never the only carrier.** Words, icons or aria phrases accompany every tone (`AgeBadge` shows '4d' plus an sr-only phrase; amber at warn, red at SLA).
- **Progressive disclosure with native details.** 31 `Disclosure` uses; the public form auto-opens 'Add more detail' when the first error is inside it.
- **Skeletons, never bare spinners.** 13 route-shaped `loading.tsx`; deliberately none under public routes.
- **Public-surface contract.** No account, password, CAPTCHA, time limit, hover-only or drag-only interaction; large type; single column; echo typed values after refusal; failure of a photo upload does not fail the submission.
- **Receipts and references.** Human-quotable reference alphabet (no 0/O/1/I/L), a phone-only outcome that tells the user to write the reference down, status lookup by reference.
- **Clipboard with fallbacks.** `navigator.clipboard`, then textarea `execCommand`, then manual select, announced via aria-live.
- **Polling instead of websockets.** `router.refresh()` every 5 seconds while a job is active, stopping when inactive, with an sr-only status (three copies of `auto-refresh.tsx`).
- **AI with a manual path.** One code path; with AI off the panel renders only the manual textarea (`queue/ai-panel.tsx`, `merge-review/ai-explain.tsx`).
- **Derive, do not duplicate.** Nav and roles matrix are computed from `can(role, permission)`; the command palette reads the same registry as the sidebar.
- **Persisted UI state in a cookie.** `nitkaa_sidebar` is read in the server layout so the rail never flashes.
- **Feedback is inline.** Alert (155 uses) and field errors; sonner is mounted but unused, so there are no transient toasts or undo.

## Content and copy

Voice (from `docs/BUILD-CONVENTIONS.md` and the code): plain, calm, specific. Say what happened and what to do next. Never 'invalid', 'forbidden', 'error' or a stack trace on a public surface. Sentence-case instructions. No exclamation marks, no emoji, no jargon for alumni aged 45 to 80.

Real strings worth keeping as patterns:

| Where | Copy |
|---|---|
| Global error (`src/app/error.tsx`) | 'Something went wrong on our side', actions Try again and Back to dashboard, digest reference in mono |
| Not found (`src/app/not-found.tsx`) | 'There is nothing at this address' |
| Forbidden (`(app)/forbidden/page.tsx`) | Names the user's role, says in words which permission was needed, lists what they can open |
| Intake down (`public/intake-unavailable.tsx`) | 'We are back shortly' (static, no refresh) |
| Public footer (`(public)/layout.tsx`) | 'You never need an account or a password here...' |
| Optional fields | '(optional)' in words, never a red asterisk |
| Prefill block | 'You are sending this as' |
| Phone-only receipt (`submit/sent`) | 'Please write this reference down now' |
| Status timeline | 'Done', 'Where it is now', 'Still to come', 'Not reached' |
| Dashboard headline | 'The two numbers that matter' with an explicit Goodhart note |
| Flag disclosure | 'What this changes' |
| Kill-switch badge | 'N features paused' plus each switch's `whenOff` sentence (`app-shell/types.ts`) |
| Irreversible dialogs | 'This cannot be unsent' |
| Skip links | 'Skip to main content' (internal), 'Skip to the main content' (public) |
| Login | 'no password', a 15-minute single-use link; the sent page never reveals whether the address exists |

Naming: product 'NITKAA Operations' (title template `%s · NITKAA Operations`), org constant `ORG_NAME = 'NITK Surathkal Alumni Association'` in the email layout, reference format `NITK-XXXX`. Centralised copy is limited to `TOKEN_FAILURE_COPY` and `PREFILL_FAILURE_COPY` (service layer); `docs/DECISIONS.md` Q9 says public copy is centralised, which overstates it, because page copy is inline in JSX. Notification labels live in `src/lib/notifications/render.ts` (`NOTIFICATION_KIND_LABELS`, e.g. 'Not used' for rejected) and state labels in `src/lib/submissions/state-machine.ts` (`STATE_LABELS_INTERNAL`). Reference-data labels (branches, chapters, rejection reasons, platforms) are in `src/lib/reference-data.ts`.

Absent: any marketing copy, landing page, pricing, FAQ, testimonials, onboarding or billing text, OpenGraph tags, sitemap. `robots.ts` disallows everything and the app is not meant to be found.

## Localisation

English only, by decision (`docs/DECISIONS.md` Q9: Kannada and Hindi deferred). There is no i18n library, no message catalogue, no locale routing; `<html lang="en">` is hard-coded in `src/app/layout.tsx` and all copy is inline in JSX.

Formatting is partly locale-aware but scattered:
- Numbers: `formatNumber` in `src/lib/utils.ts` uses `en-IN` grouping; 43 `en-IN` uses across the app.
- Dates: 14 `en-GB` uses (public status timeline, several feature `format.ts` files), time zone `Asia/Kolkata` set explicitly only on public pages; nine per-feature `format.ts` files each define their own helpers.
- Cron schedules run in IST (`docs/DECISIONS.md` #10).
- Currency is shown as plain text such as 'USD 0.30' rather than through `Intl.NumberFormat` currency style.
- Phone rules are Indian-specific (`public/contact.ts`, Indian landline format).

For Foundry: lift locale, time zone and currency into one config, route every format through one Intl module, and add a message-catalogue seam (next-intl or a plain keyed object) before a second language is needed. Layout is LTR only; nothing was tested with long strings or RTL.

## Inconsistencies

1. **Dead tokens and dead dependencies.** `accent` and `accent-soft` are defined and never used. `recharts` has zero imports (there are no real charts), `sonner` has a mounted Toaster but no `toast()` call, `date-fns`, `@radix-ui/react-accordion` and `@radix-ui/react-radio-group` are declared and unused, `Spinner` is unused (raw `Loader2` 33 times).
2. **Primitives bypassed.** Radix `Select` and `Tabs` wrappers have 0 uses while `NativeSelect` has 83 and tab bars are hand-built `Link`s five times; Radix `Checkbox` 1 use against 15 native checkboxes; 45 raw `<input` and 15 raw `<button` outside `ui/`.
3. **Copy-paste duplication.** `use-action.ts` x6, `pager.tsx` x5, `filter-rail.tsx` x4, tab bars x5, `format.ts` x9, `auto-refresh.tsx` x3, copy-to-clipboard x2.
4. **No type, spacing or breakpoint scale.** 14 distinct arbitrary `text-[...]` sizes (0.8125rem 361 times); spacing, z-index and breakpoints are Tailwind defaults with ad-hoc values.
5. **Non-text contrast.** `line` (1.30:1) and `line-strong` (1.60:1) borders on surface are below WCAG 1.4.11's 3:1, and input borders use `line-strong`; the documented bar only covers text. Thin text margins remain: info on info-soft 4.60, success on success-soft 4.68, ink-subtle on surface-muted 4.68, ink-subtle on surface-sunken 4.44.
6. **Small internal targets.** Live probe: /dashboard 13, /queue 14, /settings 6 interactive elements under 24px (native filter checkboxes 14x14, Switch 36x20, `summary` 20px high). Internal density is deliberate, but WCAG 2.5.8 is not met there; the docs scope AA best-effort to internal screens.
7. **Colour drift.** The email layout hard-codes its own hex palette (LINK `#0B4F9E` against brand `#29528D`) and the dialog overlay hard-codes an oklch value, against BUILD-CONVENTIONS 'tokens only'.
8. **No dark mode and no `color-scheme`.** Light only; form controls and scrollbars will not adapt to a dark OS setting; the email template declares `color-scheme light`.
9. **Format drift.** en-IN against en-GB dates, `Asia/Kolkata` only on public pages, currency as text, nine `format.ts` files.
10. **Copy centralisation overstated.** DECISIONS Q9 claims public copy is centralised; only two failure-copy constants are.
11. **Layout drift and density pinch points.** Content widths vary (`max-w-3xl` x3, `5xl` x2, `6xl` x5, settings a narrower centred column against a full-width dashboard). At 1440px the queue's 16rem filter rail wraps 'Under review' and 'Info requested' labels and the 'Chapter approval' tab clips; dashboard table cells truncate ('Past 3 working d') and 'Waiting on a chapter lead' wraps (screenshots 03, 04).
12. **Mobile and pattern gaps.** Drawer only on mobile, no bottom navigation; Dialog has no bottom-sheet variant; no `useOptimistic` (0 uses); no undo; no toasts.
13. **Missing assets and templates.** No logo, favicon or image assets (a 'NA' tile stands in), no landing, pricing, FAQ, testimonial or billing sections, no onboarding wizard, kanban or calendar, no chart wrapper, no data-grid features (sticky header, virtualization, column resize, density toggle).
14. **Icon aliasing.** `TriangleAlert` and `AlertTriangle` are both imported for the same glyph.
15. **Global dev banner.** `AUTH_DISABLED` shows a red non-dismissible banner across the shell; a good safety pattern but it is wired to a single env flag.
16. **Evidence limits.** Accessibility measurements are Chromium only: no screen-reader run, no WebKit or Firefox, no real device, no WCAG 1.4.12 text-spacing override; 200% zoom leaves a 2px overflow on the unsubscribe done pages.

## Module inventory

57 modules. Scores: reuse = usefulness in a different future app (1-5), maturity = battle-testedness (1-5), coupling = tie to this repo's domain, effort = S (hours) / M (a day) / L (several days) to extract and generalise.

| id | category | paths | reuse | maturity | coupling | effort |
|---|---|---|---|---|---|---|
| `tokens-semantic-palette-oklch` | design-tokens-theme | `src/app/globals.css` | 5 | 4 | low | S |
| `tokens-shape-elevation-motion` | design-tokens-theme | `src/app/globals.css` | 4 | 4 | low | S |
| `base-layer-a11y-css` | design-tokens-theme | `src/app/globals.css` | 5 | 4 | low | S |
| `density-modes-internal-vs-public` | design-tokens-theme | `src/app/globals.css`; `src/components/ui/button.tsx`; `src/components/public/styles.ts`; `src/components/public/field.tsx`; `src/app/(public)/layout.tsx` | 4 | 5 | low | M |
| `formatters-locale-utils` | other | `src/lib/utils.ts`; `src/components/queue/format.ts`; `src/components/campaigns/format.ts`; `src/components/coverage/format.ts`; `src/components/roster/format.ts` | 4 | 3 | low | S |
| `ui-button-cva` | ui-component | `src/components/ui/button.tsx` | 5 | 4 | low | S |
| `ui-badge-and-status-tone-registries` | ui-component | `src/components/ui/badge.tsx`; `src/lib/submissions/state-machine.ts`; `src/lib/outreach/shared.ts`; `src/components/campaigns/status-badge.tsx`; `src/components/queue/badges.tsx` | 5 | 4 | low | S |
| `ui-card-family` | ui-component | `src/components/ui/card.tsx` | 4 | 4 | low | S |
| `ui-page-primitives` | ui-component | `src/components/ui/page.tsx` | 5 | 4 | low | S |
| `ui-field-and-inputs` | forms-validation | `src/components/ui/field.tsx`; `src/components/ui/input.tsx`; `src/components/ui/label.tsx`; `src/components/ui/checkbox.tsx`; `src/components/ui/select.tsx` | 5 | 4 | low | S |
| `ui-radix-wrappers-switch-progress-tabs-tooltip-popover` | ui-component | `src/components/ui/misc.tsx`; `src/components/ui/select.tsx` | 4 | 3 | low | S |
| `ui-dialog-family` | ui-component | `src/components/ui/dialog.tsx` | 5 | 4 | low | S |
| `ui-dropdown-menu` | ui-component | `src/components/ui/dropdown-menu.tsx` | 4 | 3 | low | S |
| `ui-feedback-alert-empty-skeleton` | ui-component | `src/components/ui/feedback.tsx` | 5 | 5 | low | S |
| `ui-disclosure-details` | ui-component | `src/components/ui/disclosure.tsx` | 4 | 4 | low | S |
| `ui-table-primitives` | ui-component | `src/components/ui/table.tsx`; `src/components/roster/roster-table.tsx` | 4 | 3 | low | S |
| `command-palette-aria-combobox` | ui-component | `src/components/app-shell/command-palette.tsx`; `src/components/app-shell/nav.ts`; `src/components/app-shell/icons.tsx` | 4 | 4 | medium | M |
| `keyboard-shortcuts-registry-and-dialog` | ui-component | `src/components/app-shell/shortcuts-dialog.tsx`; `src/components/queue/shortcuts.ts`; `src/components/app-shell/app-shell.tsx` | 3 | 4 | medium | S |
| `link-tab-bars-and-segmented-controls` | ui-component | `src/components/queue/queue-tabs.tsx`; `src/components/merge-review/queue-tabs.tsx`; `src/components/settings/settings-tabs.tsx`; `src/app/(app)/users/users-tabs.tsx`; `src/components/coverage/controls.tsx` | 4 | 3 | medium | S |
| `pager-link-based` | ui-component | `src/components/queue/pager.tsx`; `src/components/roster/pager.tsx`; `src/components/assets/pager.tsx`; `src/components/imports/pager.tsx`; `src/components/merge-review/pager.tsx` | 4 | 3 | medium | S |
| `copy-to-clipboard-controls` | ui-component | `src/components/batches/copy-link.tsx`; `src/components/assets/copy-url.tsx` | 3 | 4 | low | S |
| `export-menu-with-consent-dialog` | ui-component | `src/components/roster/export-menu.tsx` | 3 | 3 | medium | S |
| `status-timeline-and-audit-trail` | ui-component | `src/components/public/status-timeline.tsx`; `src/components/queue/audit-trail.tsx` | 4 | 4 | medium | S |
| `review-action-bar-and-decision-dialogs` | ui-component | `src/components/queue/action-bar.tsx`; `src/components/merge-review/decision-bar.tsx`; `src/components/queue/use-action.ts` | 3 | 4 | high | L |
| `wordmark-and-brand-lockup` | ui-component | `src/components/app-shell/wordmark.tsx`; `src/components/public/masthead.tsx` | 3 | 3 | medium | S |
| `app-shell-sidebar-rail-mobile-drawer` | app-shell-desktop-mobile | `src/components/app-shell/app-shell.tsx`; `src/components/app-shell/sidebar.tsx`; `src/components/app-shell/user-menu.tsx`; `src/components/app-shell/types.ts`; `src/app/(app)/layout.tsx` | 5 | 4 | medium | M |
| `nav-registry-role-filtered` | app-shell-desktop-mobile | `src/components/app-shell/nav.ts` | 4 | 4 | medium | S |
| `three-pane-review-desk-template` | layout-page-template | `src/app/(app)/queue/queue-screen.tsx`; `src/components/queue/queue-list.tsx`; `src/components/queue/review-pane.tsx`; `src/components/queue/filter-rail.tsx` | 4 | 4 | high | M |
| `public-surface-layout-shell` | layout-page-template | `src/app/(public)/layout.tsx`; `src/app/b/[token]/layout.tsx`; `src/components/public/masthead.tsx`; `src/components/public/styles.ts` | 4 | 5 | low | S |
| `auth-screen-templates` | layout-page-template | `src/app/(auth)/layout.tsx`; `src/app/(auth)/login/page.tsx`; `src/app/(auth)/login/sent/page.tsx`; `src/app/(auth)/login/link-expired/page.tsx`; `src/app/(auth)/login/sign-in-form.tsx` | 4 | 5 | medium | S |
| `error-empty-forbidden-screen-set` | layout-page-template | `src/app/error.tsx`; `src/app/not-found.tsx`; `src/app/(app)/forbidden/page.tsx`; `src/app/(public)/submit/error.tsx`; `src/app/(public)/submit/unavailable/page.tsx`; `src/components/public/intake-unavailable.tsx` | 4 | 5 | low | S |
| `loading-skeleton-per-route` | layout-page-template | `src/app/(app)/dashboard/loading.tsx`; `src/app/(app)/queue/loading.tsx`; `src/app/(app)/roster/loading.tsx`; `src/app/(app)/coverage/loading.tsx`; `src/app/(app)/merge-review/loading.tsx` | 3 | 4 | medium | M |
| `confirmation-receipt-pages` | layout-page-template | `src/app/(public)/submit/sent/page.tsx`; `src/app/(public)/status/page.tsx`; `src/app/(public)/unsubscribe/page.tsx`; `src/app/(public)/unsubscribe/done/page.tsx` | 4 | 4 | medium | S |
| `use-action-and-actionresult` | forms-validation | `src/server/actions/types.ts`; `src/components/queue/use-action.ts`; `src/components/campaigns/use-action.ts`; `src/components/batches/use-action.ts`; `src/components/enrichment/use-action.ts`; `src/components/merge-review/use-action.ts`; `src/components/settings/use-action.ts` | 5 | 4 | low | S |
| `public-form-no-js-server-action` | forms-validation | `src/components/public/submission-form.tsx`; `src/components/public/info-request-form.tsx`; `src/app/(public)/submit/page.tsx` | 5 | 4 | medium | M |
| `public-field-set-large-type` | forms-validation | `src/components/public/field.tsx`; `src/components/public/styles.ts` | 4 | 5 | low | S |
| `smart-contact-input-parser` | forms-validation | `src/components/public/contact.ts`; `tests/unit/public/contact.test.ts` | 3 | 4 | medium | S |
| `typed-count-confirmation-and-recost` | forms-validation | `src/components/campaigns/send-controls.tsx`; `src/components/enrichment/confirm-start.tsx` | 4 | 4 | medium | M |
| `csv-import-mapping-wizard-ui` | scraping-ingestion | `src/components/imports/mapping-screen.tsx`; `src/components/imports/upload-form.tsx`; `src/components/imports/conflict-fields.tsx`; `src/components/imports/report.tsx` | 4 | 4 | medium | L |
| `filter-rail-get-form` | search-filtering | `src/components/queue/filter-rail.tsx`; `src/components/roster/filter-rail.tsx`; `src/components/merge-review/filter-rail.tsx`; `src/components/assets/filter-rail.tsx`; `src/lib/submissions/filters.ts` | 3 | 4 | medium | M |
| `batch-capture-keyboard-first-form` | forms-validation | `src/components/batches/capture-form.tsx`; `src/components/batches/duplicate-panel.tsx`; `src/components/batches/bulk-paste.tsx`; `src/components/batches/rep-panel.tsx` | 4 | 3 | high | M |
| `kpi-tiles-guardrail-dashboard` | analytics-reporting | `src/components/dashboard/headline.tsx`; `src/components/dashboard/guardrails.tsx`; `src/components/dashboard/queue-health.tsx`; `src/components/dashboard/deliverability.tsx`; `src/components/dashboard/spend.tsx`; `src/components/dashboard/coverage-summary.tsx`; `src/components/dashboard/switches.tsx`; `src/components/dashboard/metrics.ts` | 3 | 4 | high | M |
| `coverage-heatmap-grid-roving-tabindex` | analytics-reporting | `src/components/coverage/coverage-grid.tsx`; `src/components/coverage/grid-keyboard.tsx`; `src/components/coverage/controls.tsx`; `src/components/coverage/definitions.tsx` | 4 | 3 | medium | M |
| `progress-meters-and-threshold-scale` | analytics-reporting | `src/components/merge-review/score-panel.tsx`; `src/components/merge-review/bands.ts`; `src/components/dashboard/spend.tsx`; `src/components/batches/completeness.tsx`; `src/components/campaigns/warming-panel.tsx` | 4 | 3 | low | S |
| `kill-switch-indicator-and-flag-cards` | admin-console | `src/components/app-shell/kill-switch-badge.tsx`; `src/components/app-shell/types.ts`; `src/components/settings/flags-panel.tsx` | 4 | 4 | medium | M |
| `settings-crud-panels` | admin-console | `src/components/settings/branches-panel.tsx`; `src/components/settings/chapters-panel.tsx`; `src/components/settings/rejection-reasons-panel.tsx`; `src/components/settings/populations-panel.tsx`; `src/components/settings/caps-form.tsx`; `src/components/settings/settings-tabs.tsx`; `src/app/(app)/settings/layout.tsx` | 4 | 4 | medium | M |
| `rbac-matrix-and-users-panel` | rbac-tenancy | `src/app/(app)/users/roles/page.tsx`; `src/app/(app)/users/users-panel.tsx`; `src/app/(app)/users/users-tabs.tsx`; `src/app/(app)/users/layout.tsx` | 4 | 3 | medium | S |
| `ai-assist-with-manual-fallback-ui` | ai-llm | `src/components/queue/ai-panel.tsx`; `src/components/merge-review/ai-explain.tsx` | 4 | 4 | medium | M |
| `auto-refresh-server-poller` | realtime-sync | `src/components/campaigns/auto-refresh.tsx`; `src/components/enrichment/auto-refresh.tsx`; `src/components/imports/auto-refresh.tsx` | 3 | 3 | low | S |
| `multi-photo-upload-public` | storage-media | `src/components/public/photo-upload.tsx`; `src/components/queue/submission-images.tsx` | 4 | 3 | medium | M |
| `asset-library-grid-upload` | storage-media | `src/components/assets/asset-grid.tsx`; `src/components/assets/upload-dialog.tsx`; `src/components/assets/detail-panel.tsx`; `src/lib/assets/shared.ts` | 3 | 3 | high | L |
| `side-by-side-compare-and-evidence` | domain-vertical | `src/components/merge-review/pair-compare.tsx`; `src/components/merge-review/compare.ts`; `src/components/merge-review/contact-compare.tsx`; `src/components/merge-review/score-panel.tsx`; `src/components/merge-review/candidate-table.tsx`; `src/components/merge-review/origin-panel.tsx` | 4 | 2 | high | M |
| `email-layout-block-dsl` | messaging-notifications | `src/lib/email/templates/layout.ts`; `tests/unit/adapters/email-templates.test.ts`; `src/lib/notifications/render.ts` | 4 | 5 | low | S |
| `a11y-measurement-harness` | testing-qa | `tests/a11y/measure.ts`; `tests/a11y/public-surfaces.spec.ts`; `tests/a11y/internal-screens.spec.ts`; `tests/a11y/keyboard.spec.ts`; `tests/e2e/fixtures/a11y.ts`; `tests/unit/public/axe.ts`; `tests/unit/public/a11y.test.tsx`; `docs/ACCESSIBILITY.md`; `playwright.config.ts` | 5 | 5 | medium | M |
| `ui-conventions-contract` | dev-process-agents | `docs/BUILD-CONVENTIONS.md`; `docs/DECISIONS.md`; `.prettierrc.json` | 5 | 5 | low | S |
| `public-copy-voice-guide` | content-seo-marketing | `src/components/public/token-problem.tsx`; `src/lib/submissions/info-token.ts`; `src/lib/submissions/prefill-token.ts`; `docs/BUILD-CONVENTIONS.md` | 4 | 4 | low | S |
| `metadata-title-template-noindex` | content-seo-marketing | `src/app/layout.tsx`; `src/app/robots.ts` | 4 | 3 | low | S |

## Module notes

Suggested Foundry extraction order (highest reuse, lowest coupling, already measured):
1. `tokens-semantic-palette-oklch`, `tokens-shape-elevation-motion`, `base-layer-a11y-css` plus a dark set and chart-series tokens.
2. The `ui-*` primitive kit with a gallery page that exercises every wrapper (including the unused Radix Select, Tabs and Spinner).
3. `density-modes-internal-vs-public` and `public-surface-layout-shell`, `public-field-set-large-type`, `public-form-no-js-server-action`.
4. `use-action-and-actionresult`, `app-shell-sidebar-rail-mobile-drawer`, `nav-registry-role-filtered`, `command-palette-aria-combobox`.
5. `error-empty-forbidden-screen-set`, `auth-screen-templates`, `confirmation-receipt-pages`, `loading-skeleton-per-route`.
6. `a11y-measurement-harness`, `ui-conventions-contract`, `email-layout-block-dsl`.
7. Hoist the five-times-copied pieces (`pager-link-based`, `link-tab-bars-and-segmented-controls`, `filter-rail-get-form`, `auto-refresh-server-poller`, `formatters-locale-utils`) once instead of copying them again.
8. Treat `review-action-bar-and-decision-dialogs`, `kpi-tiles-guardrail-dashboard`, `side-by-side-compare-and-evidence`, `batch-capture-keyboard-first-form` and `asset-library-grid-upload` as pattern references, not extractable code.

### `tokens-semantic-palette-oklch` - Semantic oklch colour tokens (Tailwind v4 @theme)
27 semantic colour tokens in one CSS-first @theme block: cool neutral ramp (hue 250-255), one sober brand blue (hue 258) with hover/soft/border/ink, an unused accent, and success/warning/danger/info each with -soft and -border. Every text/background pair that ships was measured and the two failing ones (ink-subtle, warning) were fixed by lowering lightness.
- Interface: Utilities bg-canvas|surface|surface-muted|surface-sunken, border-line|line-strong, text-ink|ink-muted|ink-subtle|ink-inverse, brand|brand-hover|brand-soft|brand-border|brand-ink, accent|accent-soft, success|warning|danger|info with -soft and -border
- External: tailwindcss ^4, @tailwindcss/postcss
- To generalise: Change the three hue numbers (neutral 250-255, brand 258, accent 42) and re-run the contrast table; add chart-series tokens and a dark set (neither exists); keep the paired soft/border/ink convention.
- Evidence: docs/ACCESSIBILITY.md measured pairs; tests/a11y/measure.ts paints a pixel to resolve oklch; my own recompute matches the documented 5.07 / 4.68 / 5.73 / 4.60 ratios; D21 contrast defect fixed in docs/AUDIT-2.md

### `tokens-shape-elevation-motion` - Radius, tinted shadow and motion tokens
Five radius steps (xs .25rem to xl 1rem), four shadows tinted with the ink hue (255) instead of pure black, two named animations (fade-in 140ms, slide-up 180ms) and a global prefers-reduced-motion block. Small, complete, and actually used (rounded-lg 111 times, shadow-xs 21).
- Interface: --radius-xs..xl, --shadow-xs..lg, --animate-fade-in, --animate-slide-up (utilities rounded-*, shadow-*, animate-*)
- To generalise: Values only; add a duration/easing scale and an explicit spacing and z-index scale (currently ad-hoc z-10/20/30/50).
- Evidence: usage counts by grep: rounded-lg 111, rounded-md 43, rounded-full 35; shadow-xs 21, shadow-lg 6, shadow-md 2

### `base-layer-a11y-css` - Accessible base layer (focus ring, skip link, tnum, reduced motion)
The base CSS every app should start with: body 0.875rem/1.5 antialiased on canvas, a 2px brand :focus-visible ring with 2px offset, ::selection in brand-soft/brand-ink, .tnum tabular numbers, .skip-link, .scroll-slim, an sr-only-focusable utility, text-size-adjust 100% and a reduced-motion block that neutralises every animation and transition.
- Interface: classes .tnum, .skip-link, .scroll-slim; @utility sr-only-focusable; global :focus-visible
- To generalise: Copy as-is; swap the ring colour token.
- Evidence: focus ring measured on 22/22 controls and keyboard-only journey of 198 keystrokes in docs/ACCESSIBILITY.md

### `density-modes-internal-vs-public` - Two density modes: dense internal (14px) and large public (18px, 44px targets)
A first-class density switch: the .public-surface wrapper lifts type to 1.125rem/1.6 and forces inputs, selects, textareas and buttons to min-height 2.75rem; the Button has a public size (min-h-12, 18px) and PUBLIC_BUTTON adds whitespace-normal. One codebase serves ops staff (dense, keyboard-first) and alumni aged 45 to 80 (WCAG 2.2 AA as a hard bar).
- Interface: class .public-surface on a wrapper; <Button size="public">; PUBLIC_BUTTON constant; PublicField/PublicInput set
- To generalise: Rename to a generic data-density attribute with compact | comfortable | large presets so one component set serves staff and customer surfaces.
- Evidence: public pages: 12/12 surfaces 0 axe violations, smallest target 249x51 px, min body 18px (docs/ACCESSIBILITY.md); live probe: /submit on Pixel 5 min target height 44px

### `formatters-locale-utils` - Locale-aware formatting helpers (en-IN numbers, Asia/Kolkata dates)
cn() (clsx + tailwind-merge), formatNumber (en-IN grouping), pct, initials, truncate, workingDaysBetween and a human-quotable reference generator (alphabet without 0/O/1/I/L, NITK-XXXX). Nine per-feature format.ts files re-implement date and number formatting and have drifted (43 en-IN vs 14 en-GB uses).
- Interface: cn, formatNumber, pct, initials, truncate, workingDaysBetween, reference generator
- To generalise: Collapse the nine format.ts into one Intl-based module with locale and time zone injected from config.
- Evidence: no unit test located for utils.ts or the per-feature format.ts files; drift found by grep of toLocaleString and Intl usage (43 en-IN vs 14 en-GB)

### `ui-button-cva` - Button (cva variants, sizes, asChild)
class-variance-authority button: variants primary, secondary, ghost, danger, danger-outline, success, link; sizes sm h-8, md h-9, lg h-10, public min-h-12, icon size-9, icon-sm size-8; asChild via Radix Slot; defaults secondary/md and type=button so it never submits a form by accident. No loading prop (call sites compose Loader2 by hand 33 times).
- Interface: <Button variant size asChild /> and exported buttonVariants()
- External: class-variance-authority, @radix-ui/react-slot, tailwind-merge
- To generalise: Add a loading prop that swaps in the (currently unused) Spinner and disables the button.
- Evidence: used on nearly every screen; rendered in all six screenshots

### `ui-badge-and-status-tone-registries` - Badge plus status-to-tone registries
Pill badge with tones neutral, brand, success, warning, danger, info, solid, plus the pattern of one registry mapping each domain state to a tone and a plain-words label (STATE_LABELS_INTERNAL, STATE_TONES, CAMPAIGN_STATUS_TONES). AgeBadge shows a short value ('4d') with a screen-reader phrase and goes amber at warn, red at SLA.
- Interface: <Badge tone>; const XXX_TONES: Record<State, Tone>; const XXX_LABELS: Record<State, string>
- To generalise: Keep Badge and the registry pattern; replace the domain state lists.
- Evidence: 95 Badge uses; colour is never the sole carrier (text always present)

### `ui-card-family` - Card family
Card, CardHeader, CardTitle (0.9375rem), CardDescription, CardContent, CardFooter on surface with line border and shadow-xs. Used 42 times.
- Interface: <Card><CardHeader><CardTitle/>...
- To generalise: None.

### `ui-page-primitives` - PageHeader, Stat, Section, DescriptionList
The page-composition kit: PageHeader (full-width bar on surface with border-b px-6 py-4; truncating h1 text-lg font-semibold, description, actions, and a children slot that settings uses for its tab bar), Stat (label/value/hint/tone, tabular-nums text-2xl), Section (30 uses) and DescriptionList. Gives every internal screen the same skeleton.
- Interface: <PageHeader title description actions/>, <Stat label value hint tone/>, <Section/>, <DescriptionList items/>
- To generalise: Add a responsive breadcrumb slot; title size is currently fixed text-lg.
- Evidence: PageHeader 41 uses, Stat 69 uses, Section 30 uses

### `ui-field-and-inputs` - Field, Input, Textarea, Label, Checkbox, NativeSelect
Accessible form kit: Field wires label, hint, error (role=alert with a warning glyph) and required to aria-describedby through useFieldProps; Input h-9 and Textarea min-h-24 take an invalid prop mapped to aria-invalid; NativeSelect h-11 text-base is the select actually used (83 uses). Radix Checkbox exists but native checkboxes are used 15 times versus 1.
- Interface: <Field id label hint error required>{(props)=>...}</Field>, useFieldProps(), <Input invalid/>, <NativeSelect/>
- External: @radix-ui/react-checkbox, @radix-ui/react-label
- To generalise: Decide one checkbox and one select implementation; raw <input> (45) and <button> (15) still bypass the kit.
- Evidence: Field 50 uses, NativeSelect 83 uses, Textarea 21 uses; axe-clean on internal screens after D21

### `ui-radix-wrappers-switch-progress-tabs-tooltip-popover` - Radix wrappers: Switch, Progress, Tooltip, Popover, Separator (Tabs and Select unused)
Thin styled wrappers over Radix: Switch h-5 w-9, Progress with tones brand/success/warning/danger (duration-300), Tooltip that also opens on focus (delay 200), Popover w-72, Separator, plus Tabs and a Radix Select that have zero call sites because the app hand-builds link tab bars and uses native selects.
- Interface: Switch, Progress(tone), Tooltip/TooltipProvider, Popover, Separator, Tabs*, Select*
- External: @radix-ui/react-switch, @radix-ui/react-progress, @radix-ui/react-tooltip, @radix-ui/react-popover, @radix-ui/react-tabs, @radix-ui/react-select, @radix-ui/react-separator
- To generalise: Ship Switch/Progress/Tooltip/Popover; treat Tabs/Select as untested and exercise them in the Foundry gallery before trusting.
- Evidence: Progress 11 uses, Switch 7, Popover 4, Tooltip 4; Tabs and Radix Select 0 uses

### `ui-dialog-family` - Dialog, Header, Body, Footer (Radix)
Radix dialog with a blurred 45% ink overlay (hard-coded oklch, not a token), content max-w-lg rounded-xl with the slide-up animation, DialogHeader/Body/Footer and hideClose. Reused as the mobile navigation drawer (w-[17rem]) and for every confirmation. No bottom-sheet variant.
- Interface: <Dialog><DialogContent hideClose>...</DialogContent></Dialog>
- External: @radix-ui/react-dialog
- To generalise: Promote the overlay colour to a --color-scrim token; add side="left|bottom" variants.
- Evidence: 35 uses; keyboard-only journeys cover dialogs

### `ui-dropdown-menu` - Dropdown menu (Radix)
Radix dropdown with Item (tone danger), CheckboxItem, Label, Separator and Sub* parts; used by the user menu and the roster export menu.
- Interface: DropdownMenu, DropdownMenuItem tone, CheckboxItem, Sub*
- External: @radix-ui/react-dropdown-menu

### `ui-feedback-alert-empty-skeleton` - Alert, EmptyState, Skeleton (Spinner unused)
The feedback trio the conventions mandate instead of bare spinners or toasts: Alert tones neutral/info/success/warning/danger (role=alert for danger and warning, role=status otherwise), EmptyState (icon, title, description, action) and Skeleton (animate-pulse on surface-sunken). The result is inline feedback everywhere; sonner is mounted but never called.
- Interface: <Alert tone title>, <EmptyState icon title description action/>, <Skeleton className/>
- To generalise: Add a toast adapter on top of sonner for transient success messages and delete or wire the unused Spinner.
- Evidence: Alert 155 uses, Skeleton 97, EmptyState 35; BUILD-CONVENTIONS forbids bare spinners

### `ui-disclosure-details` - Disclosure (native details/summary)
A native <details> accordion with a rotating chevron, closed by default, working with JS disabled. Chosen over the declared-but-unused Radix accordion; 31 uses for 'What this changes' style progressive disclosure.
- Interface: <Disclosure summary defaultOpen>
- Evidence: 31 uses; works on the no-JS public form (Add more detail)

### `ui-table-primitives` - Table primitives and sortable header links
Table, THead, TBody, TRow (interactive variant) and TableWrap at text-[0.8125rem] with px-3 py-2 cells, plus a server-rendered sort header made of links. No sticky header, virtualization, column resize, selection or density toggle; some dashboard table cells truncate at 1440px.
- Interface: <TableWrap><Table><THead/><TBody><TRow interactive/>
- To generalise: Add sticky header, row selection and a density prop before it can stand in for a data-grid.
- Evidence: 34 Table uses

### `command-palette-aria-combobox` - Command palette (ARIA combobox/listbox)
Ctrl/Cmd+K or / opens a modal palette built on the ARIA combobox/listbox pattern: ranked score 0-6 over label, keywords and description, arrow/Home/End/Enter, grouped headings, extra commands (toggle sidebar, shortcuts, sign out). Items come from the same role-filtered nav registry as the sidebar, so it never offers a forbidden page.
- Interface: <CommandPalette items commands open onOpenChange/>; item = {href,label,description,keywords,icon key}
- To generalise: Inject items and commands via props; icon-by-string-key map is needed because server components cannot pass component references.
- Evidence: screenshot 06; no dedicated test located (tests/unit/auth/navigation.test.ts covers the registry that feeds it)

### `keyboard-shortcuts-registry-and-dialog` - Shortcut registry with visible alternatives and help dialog
Shortcuts are declared as {keys, what, alsoAt} so the help dialog can print where each is also reachable by mouse; handlers ignore keystrokes while typing; ? opens the dialog; a/r/i/p in the queue use aria-keyshortcuts plus a visible kbd hint strip. Rule: no shortcut-only functionality.
- Interface: SHORTCUTS: {keys, what, alsoAt}[]; aria-keyshortcuts on buttons
- To generalise: Lift the global handler into a useShortcuts(registry) hook.
- Evidence: tests/unit/queue/review-actions.test.tsx; docs/ACCESSIBILITY.md reports a 198-keystroke keyboard-only journey with 0 pointer events (tests/a11y/keyboard.spec.ts)

### `link-tab-bars-and-segmented-controls` - Link-based tab bars and segmented controls
Five hand-built tab bars that are plain <Link>s with aria-current and URL-as-state (queue tabs add a mask-image fade for horizontal scroll; coverage has ViewTabs and MeasureTabs as segmented controls). Works without JS and every tab is an address.
- Interface: <LinkTabs items activeHref/> (to be extracted)
- To generalise: Extract one LinkTabs component with scrollable and segmented variants.
- Evidence: 5 copies; Radix Tabs wrapper unused

### `pager-link-based` - Link-based pager
Server-friendly previous/next pager with page counts, copied five times (assets, imports, merge-review, queue, roster). Pure links so pagination state lives in the URL.
- Interface: <Pager page pageSize total hrefFor/>
- To generalise: Extract once; take a hrefFor callback.
- Evidence: 5 copies

### `copy-to-clipboard-controls` - Copy-to-clipboard with textarea and manual-select fallbacks
Copy button that tries navigator.clipboard, then a hidden textarea execCommand fallback, then selects the text for manual copy, announcing the result in an aria-live region.
- Interface: <CopyLink value label/>

### `export-menu-with-consent-dialog` - Export menu with consent dialog
Dropdown listing export formats; choosing one opens a Dialog that states what personal data leaves the system before the download starts.
- Interface: <ExportMenu formats consentText/>

### `status-timeline-and-audit-trail` - Status stepper and audit-trail timeline
Two timelines: a public four-step stepper that says 'Done', 'Where it is now', 'Still to come' or 'Not reached' in words with aria-current=step and Asia/Kolkata en-GB dates, and an internal vertical audit trail, newest first.
- Interface: <StatusTimeline steps/>, <AuditTrail events/>
- Evidence: tests/unit/public/pages.test.tsx

### `review-action-bar-and-decision-dialogs` - Review action bar with decision dialogs
Sticky bottom action bar (Approve, Reject, Request info, Publish, Archive, Reopen) where each action opens a dialog that names the recipient and the reference, states 'This cannot be unsent', and runs refusal logic before any round trip with a field-level error. Shortcuts a/r/i/p with a visible hint strip. Roughly 700 and 473 lines; the pattern is gold, the code is domain-bound.
- To generalise: Extract the confirm-dialog shell (names target, irreversible warning, field error from ActionResult) and leave domain actions behind.
- Evidence: tests/unit/queue/review-actions.test.tsx, tests/unit/merge-review/screen.test.tsx

### `wordmark-and-brand-lockup` - Wordmark and masthead lockup
No image assets exist; the mark is a bg-brand 'NA' tile (size-7 internal, size-10 public) beside a two-line name. The public masthead is deliberately not a link.
- Interface: <Wordmark compact/>, <PublicMasthead/>
- To generalise: Replace the monogram with a configured logo slot and an org-name constant.

### `app-shell-sidebar-rail-mobile-drawer` - App shell: collapsible sidebar rail with mobile drawer
Sticky h-svh sidebar (w-60 expanded, w-[3.75rem] icon rail with tooltips and sr-only labels) from lg, mobile topbar h-12 with the same nav in a Dialog drawer (w-[17rem], max-w-[85vw]); collapse state persisted in a cookie (nitkaa_sidebar, 1 year) and read server-side so there is no flash; Ctrl/Cmd+B toggles; skip link; a red non-dismissible banner when auth is disabled; footer with kill-switch badge and user menu (initials avatar, role and chapter Badges, sign out).
- Interface: <AppShell nav user paused collapsedInitial>{children}</AppShell>
- To generalise: Feed NAV_GROUPS and brand from config; no bottom-nav variant for mobile.
- Evidence: screenshots 03-06; tests/a11y/internal-screens.spec.ts scans 18 screens

### `nav-registry-role-filtered` - Role-filtered navigation registry
One NAV_GROUPS array (Content, Roster, Insight, Outreach, Admin) of items with permission, icon key, description and keywords; navigationFor(role) filters through can(); activeHref picks the longest matching prefix; homeFor(role). Feeds both the sidebar and the command palette.
- Interface: NAV_GROUPS, navigationFor(role), activeHref(pathname), homeFor(role)
- To generalise: Permission strings come from the host RBAC module.
- Evidence: tests/unit/auth/navigation.test.ts (permission-derived nav, per-role sets, active-item matching)

### `three-pane-review-desk-template` - Three-pane review desk (filters | list | detail)
Master-detail desk: filter rail lg:w-64, list lg:w-[24rem], detail flex-1; below lg the panes stack and the detail replaces the list when a row is selected; selection, filters and page live in the URL so every row is an address. Cramped at 1440px (screenshot 04).
- Interface: <ReviewDesk filters list detail selectedId/>
- To generalise: Make pane widths props, and collapse the filter rail to a popover under xl.
- Evidence: screenshot 04; tests/unit/queue/queue-list.test.tsx, queue-screen.test.ts, review-pane.test.tsx

### `public-surface-layout-shell` - Public (no-account) layout shell
Layout for login-free pages: .public-surface wrapper, skip link, PublicMasthead, single column max-w-[42rem] px-5 sm:px-6, footer reassurance paragraph ('You never need an account or a password here...'). Documented rule: no loading.tsx under public routes because a Suspense fallback can stick on no-JS or old Android browsers.
- Interface: export default function PublicLayout({children})
- Evidence: 12/12 public surfaces axe-clean, works with JS off

### `auth-screen-templates` - Passwordless sign-in screen set
Centred max-w-[26rem] column: Wordmark, h1, Alerts for signed-out and returnTo, one email input (h-11), no-password copy ('15-minute single-use link'), a check-your-inbox page (MailCheck icon, wording that never reveals whether the address exists) and an expired-link page; dev-mode panel shows the link locally.
- Interface: login, login/sent, login/link-expired routes
- To generalise: Pair with the auth-identity module of the platform lens.
- Evidence: /login is in the internal a11y scan (tests/a11y/internal-screens.spec.ts); the D21 contrast defect was found on /login and /settings

### `error-empty-forbidden-screen-set` - Error, not-found, forbidden and intake-unavailable screens
Calm, specific failure screens: 'Something went wrong on our side' with Try again, Back to dashboard and a digest reference in mono; 'There is nothing at this address' (Compass icon); a forbidden page that names the user's role, says in plain words what permission was needed and lists what they CAN open as link cards; a static 'We are back shortly' page with no refresh.
- Interface: app/error.tsx, app/not-found.tsx, (app)/forbidden/page.tsx
- Evidence: tests/unit/public/degraded.test.tsx

### `loading-skeleton-per-route` - Per-route loading.tsx skeletons shaped like the final layout
Thirteen hand-built loading.tsx files (assets, batches x2, campaigns x2, coverage, dashboard, enrichment, merge-review x2, queue, roster x2) that mimic the final layout with Skeleton blocks. Never bare spinners; deliberately absent under public routes. Screenshot capture in dev mode actually caught the queue skeleton.
- To generalise: Generate skeletons from a page-layout descriptor instead of copying.
- Evidence: 13 loading.tsx; Skeleton 97 uses

### `confirmation-receipt-pages` - Confirmation and status-lookup pages
Receipt pattern: huge tabular reference (text-[2.25rem] sm:text-[2.75rem] tracking-[0.08em]), three outcomes by contact route (email, sending, none); the 'none' variant is a warning-soft box with border-2 saying 'Please write this reference down now'. Status page uses outcome-coloured panels and shows a rejection reason in full. Unsubscribe pages are force-static.
- Interface: submit/sent?ref=...&via=email|sending|none
- Evidence: tests/unit/public/phone-only.test.tsx; screenshot 02

### `use-action-and-actionresult` - ActionResult contract and useAction hook
ActionResult<T> = {ok:true,data} | {ok:false,error,field?}; useAction() returns pending, failure, notice, run, refuse, reset plus fieldError and formError helpers so server actions, optimistic refusals and field flagging share one shape. Copied into six feature folders. Pessimistic useTransition then router.refresh(); no useOptimistic.
- Interface: type ActionResult<T>; useAction() -> {pending, failure, notice, run, refuse, reset, fieldError, formError}
- To generalise: Extract one hook and add an optional optimistic mode.
- Evidence: 6 identical copies in production use

### `public-form-no-js-server-action` - Server-action form that works without JavaScript
useActionState form with noValidate, client validation that mirrors server wording, uncontrolled fields that adopt pre-hydration DOM values, echo of typed values after a refusal, scroll and focus to the first error with auto-open of the Add more detail details block, a native 44px consent checkbox, six visible fields and a token-prefill block ('You are sending this as'). 541 lines.
- Interface: <SubmissionForm action initial prefill/>
- To generalise: Field definitions and wording come from a schema; keep the hydration-adoption and echo logic.
- Evidence: tests/unit/public/form.test.tsx, tests/e2e/public/submit.spec.ts, tests/a11y/keyboard.spec.ts; screenshot 01

### `public-field-set-large-type` - Large-type public field set
PublicField (18px semibold label, '(optional)' in words instead of a red asterisk, hint, error with TriangleAlert), PublicInput h-12 rounded-lg, PublicTextarea, PublicSelect native, with a context hook usePublicFieldProps. 69 uses.
- Interface: <PublicField label hint error optional><PublicInput/></PublicField>
- Evidence: smallest measured target 249x51 px

### `smart-contact-input-parser` - One-box email-or-phone parser
A single input accepts an email or an Indian phone number; parseContact, contactError and contactAssurance tell the user in plain words which route they will be reached on. Indian landline format handled.
- Interface: parseContact(text), contactError(text), contactAssurance(text)
- To generalise: Swap the Indian number rules for a libphonenumber-based region config.
- Evidence: tests/unit/public/contact.test.ts

### `typed-count-confirmation-and-recost` - Typed-count confirmation and re-cost on open
Two guard-rail dialogs for expensive or irreversible actions: typing the recipient count to confirm for sends over 500, and re-counting or re-costing when the dialog opens then posting back confirmedRecords so the server can reject a stale confirmation.
- Interface: <SendControls/>, <ConfirmStart/>
- Evidence: no component-level test located for send-controls or confirm-start (server-side re-check is a platform concern)

### `csv-import-mapping-wizard-ui` - CSV column-mapping wizard UI
Upload then map columns with sample rows shown under each header, a batch-year basis panel, conflict-field picker and a run report. Domain field list is hard-wired.
- Interface: <MappingScreen headers samples targets onSubmit/>
- To generalise: Target fields and validators become props.
- Evidence: tests/unit/imports covers the mapping engine and parser, not the screen

### `filter-rail-get-form` - Filter rail as a plain GET form with chips
Filters are an HTML GET form so state lives in the URL and works without JS; applied filters render as removable chips. Four near-identical copies.
- Interface: <FilterRail groups values/> producing ?key=value
- To generalise: Extract with a filter schema.
- Evidence: 4 copies; 16rem width wraps checkbox labels at 1440px

### `batch-capture-keyboard-first-form` - Keyboard-first data capture form with live duplicate lookup
Enter saves and returns the cursor to the name field, a debounced AbortController lookup flags duplicates and Enter diverts to a decision on an unresolved match; bulk paste and a rep (field volunteer) surface at b/[token].
- Interface: <CaptureForm/>
- Evidence: tests/unit/batches/capture.test.ts, rep-surface.test.tsx

### `kpi-tiles-guardrail-dashboard` - KPI tiles and guardrail table
Two brand-soft headline tiles ('The two numbers that matter') with an explicit Goodhart note, a guardrails table with three states (within, breached, unmeasured), and queue-health, deliverability, spend, coverage and switch cards. Uses Stat; no chart library at all.
- Interface: <Headline/>, <Guardrails/>
- To generalise: Keep the three-state guardrail pattern and the unmeasured state; metrics registry becomes config.
- Evidence: screenshot 03; tests/unit/dashboard/page.test.tsx, metrics.test.ts

### `coverage-heatmap-grid-roving-tabindex` - Heat grid with roving tabindex
Year by branch grid with a five-step single-hue ramp (bg-surface, bg-brand/10, /22, /36, /52), the figure printed in every cell, marks for no records, nobody identified and no registrar figure, every cell a link with a full aria-label, and arrow/Home/End/PageUp/PageDown navigation.
- Interface: <CoverageGrid rows cols cells/> + useGridKeyboard()
- To generalise: Row, column and measure definitions become props.
- Evidence: tests/unit/coverage-ui/grid.test.tsx

### `progress-meters-and-threshold-scale` - Progress meters and threshold scale
Since recharts is unused, quantitative display is Progress bars, a ThresholdScale bar (role=img with a text alternative), completeness meters and warm-up ramps.
- Evidence: tests/unit/merge-review/screen.test.tsx; Progress used in 11 places

### `kill-switch-indicator-and-flag-cards` - Kill-switch indicator and feature-flag cards
Sidebar footer popover 'N features paused' (PowerOff, text-warning) that lists what is off and what each switch's whenOff does; settings flag cards get a 3px warning left border when off and ask for confirmation only when turning ON.
- Interface: KILL_SWITCHES = {key,label,whenOff}[]; <KillSwitchBadge paused/>; <FlagsPanel/>
- Evidence: screenshot 05

### `settings-crud-panels` - Settings tabs and Dialog-CRUD panels
Settings layout with PageHeader and link tabs (-mb-4 rule), each panel a table plus Dialog create/edit with EmptyState and ActionResult field errors. Settings content is a centred narrower column than the dashboard.
- Evidence: tests/unit/settings covers actions, meta and parsing (no panel component tests); screenshot 05

### `rbac-matrix-and-users-panel` - Role matrix derived from can()
Roles and permissions matrix rendered by calling can(role, permission) for every cell, so documentation cannot drift from enforcement; the users panel wires invite, resend sign-in link, activate/deactivate and edit through server actions in a Dialog.

### `ai-assist-with-manual-fallback-ui` - AI assist panel with manual fallback
One code path: with AI paused or off the panel renders only the manual textarea, and the kill-switch badge explains why; with AI on, drafted suggestions are always editable before use.
- Evidence: tests/unit/queue/review-pane.test.tsx; the AI service and evals/ are out of lens

### `auto-refresh-server-poller` - Auto-refresh poller
router.refresh() every 5 seconds while a job is active, stops when inactive, announces via an sr-only status. Three copies.
- To generalise: Extract with an interval and an isActive prop.

### `multi-photo-upload-public` - Public multi-photo upload
Single large choose-photos button (no drop zone), object-URL previews, per-file status (uploading, done, failed), 90s timeout, max 10, and a failure does not fail the submission.

### `asset-library-grid-upload` - Asset library grid, upload dialog and detail panel
Lazy-thumbnail grid with selection, upload dialog and detail panel; follows the sibling shared.ts rule so client components never import lib barrels.

### `side-by-side-compare-and-evidence` - Pair compare with evidence lists
Compare two records field by field with evidence lists towards, against and neutral beside a score and a threshold scale. Domain-heavy but the layout generalises to any review of two candidates.
- Evidence: tests/unit/merge-review/screen.test.tsx, compare.test.ts

### `email-layout-block-dsl` - Email layout with block DSL
Table-based 600px layout driven by a block DSL (heading, text, reference, callout, button, link, list, details, divider, raw); 18px/1.6 body, never below 16px, big button, no images or tracking pixel, HTML and text from one source, visible unsubscribe line. Its own hex palette drifts from the oklch tokens.
- Interface: renderEmail(input: LayoutInput): RenderedEmail; exports EmailBlock, ORG_NAME, escapeHtml, safeUrl, wrapText
- To generalise: Generate the hex constants from the token file; make ORG_NAME configurable.
- Evidence: email-templates tests

### `a11y-measurement-harness` - Accessibility measurement harness (axe + measured metrics)
Playwright + @axe-core/playwright projects (desktop, mobile Pixel 5, a11y) that measure min font size, line-height, target sizes, contrast (by painting a pixel because oklch breaks regex-on-rgb), 200% zoom overflow, focus-ring thickness and a keyboard-only journey, and assert axe rules passed rather than skipped; docs state exactly what is not covered.
- External: @playwright/test, @axe-core/playwright, vitest
- To generalise: Route list and thresholds from a config file.
- Evidence: docs/ACCESSIBILITY.md figures; CI runs axe in the e2e job

### `ui-conventions-contract` - UI conventions contract (docs)
A short written contract that every contributor and agent follows: use src/components/ui/*, tokens only (no raw hex or Tailwind palette), 13-14px internal and 18px/44px public, .tnum for numbers, Skeleton and EmptyState not bare spinners, copy is plain, calm, specific; client components do not import lib barrels at runtime; prettier with prettier-plugin-tailwindcss.
- Evidence: the repo follows it; only two hard-coded colour exceptions found

### `public-copy-voice-guide` - Plain-language voice and failure-copy centralisation
Voice rules (say what happened and what to do, never 'invalid', 'forbidden' or 'error', no stack traces, sentence-case instructions) plus the two constants that centralise service failure copy (TOKEN_FAILURE_COPY, PREFILL_FAILURE_COPY).

### `metadata-title-template-noindex` - Metadata title template and noindex robots
Root metadata with title template '%s · NITKAA Operations', a viewport that does not disable zoom, TooltipProvider, Inter via next/font and the Sonner Toaster; robots disallows everything. No sitemap, OpenGraph or favicon exist.


## Coverage

Read: README.md, docs/BUILD-CONVENTIONS.md, docs/ACCESSIBILITY.md, docs/DECISIONS.md and parts of docs/AUDIT.md and docs/AUDIT-2.md; src/app/globals.css and src/app/layout.tsx; all 15 files of src/components/ui; all 10 of src/components/app-shell; src/components/public (11 files) and the (public), (auth) and b/[token] routes; src/components/{queue,dashboard,coverage,merge-review,settings,imports,campaigns,enrichment,batches,assets,roster}; every loading.tsx, error.tsx, not-found.tsx and forbidden page; src/lib/email/templates/layout.ts and its tests; src/lib/utils.ts and the state/tone registries; tests/a11y and the public unit/e2e a11y tests. Rendered the real app (local Postgres, seeded, AUTH_DISABLED, four demo submissions) from a copy outside the repo and captured six screenshots (shots/01..06) plus live Playwright measurements; the nitksaa repo was not modified. Skipped as outside the experience lens (covered by the platform lens): src/lib/{enrichment,identity,jobs,storage,verification,csv,cron,net} and non-UI parts of src/lib/ai, src/db (schema, migrations), src/server/actions and src/app/api route handlers, evals/, scripts/, Dockerfile, railway.*, docker-compose and .github CI, and non-UI unit and e2e tests. Not present in the repo, so nothing to inventory: dark mode, i18n, logo/favicon/image assets, marketing/landing/pricing/FAQ/testimonial/billing sections, onboarding wizard, kanban, calendar, charts, toast usage. Not verified: screen-reader behaviour, WebKit/Firefox rendering, real-device behaviour; contrast ratios and sRGB hex values were recomputed by me from the oklch tokens.


Directory accounting (from `git ls-files | cut -d/ -f1-3 | sort | uniq -c`): in the inventory are `src/app/(app)` (77 files), `src/app/(public)` (10), `src/app/(auth)` (6), `src/app/b` (4), `src/app/` root files, and `src/components/{queue 16, ui 15, merge-review 15, campaigns 15, batches 15, settings 11, roster 11, public 11, enrichment 11, app-shell 10, coverage 9, imports 8, dashboard 8, assets 7}`, `src/lib/email`, `src/lib/utils.ts`, `tests/a11y`, `tests/unit/public`, `docs/`. Skipped for this lens and left to the platform lens: `src/lib/*` domain services (enrichment 16, submissions 15, ai 15, outreach 12 and the rest), `src/db/schema` (6) and `src/db/migrations` (6), `src/server/actions` (10), `src/app/api` (5), `tests/unit/*` and `tests/e2e/*` other than the UI and accessibility ones, `evals/`, `scripts/` and deployment files.

Secrets: no real secret found. `.env.example` holds empty or placeholder values; it contains a local-dev placeholder database credential inside an example connection string (value not reproduced here), which is also referenced in `README.md` and the `playwright.config.ts` defaults.
