# vep (Vidhyaashram AI) — EXPERIENCE lens

Repo: `/home/user/vep` (read-only). Lens: the visual and interaction layer. Evidence base: every file under `apps/web/src` (about 8,000 lines of TS/TSX, measured 8,014, plus the 466-line `globals.css`), `apps/mobile`, the generated-document code, user-facing strings in the gateway and API, and a live render (Next dev server on a scratch copy, fictitious mock API, Playwright screenshots in `shots/01-06`, axe-core runs at 1280px and 390px). Nothing here was invented: measured values are labelled "measured".

Note on sources: this repo has no CLAUDE.md, AGENTS.md, gemini.md, DESIGN.md, PRODUCT.md, WORK_LOG.md or `architecture/`. Design rationale lives in code comments (especially the `globals.css` header, `ui.tsx` Badge, `motion.tsx`, `viz.tsx`, `art.tsx`, `avatar.tsx`), `README.md` and `docs/`.

## Design language

**One-line character:** a calm, warm, careful campus product. Warm-stone canvas with a barely-there 52px graph-paper grid and three soft colour washes; white cards lit by ink-tinted shadows; a red-to-maroon highlight; four product colour identities; a mechanical-but-warm grotesk (Space Grotesk) for headings and numbers; illustrations drawn in code and of the place (campus hall, ruled paper, ledger).

**Personality traits evidenced in code and copy**
- Honest and anti-hype: stubs explain themselves (`sso-button.tsx`), AI involvement is always labelled ("AI-assisted · confirmed", "AI pre-grade · awaiting you"), the tutor abstains out loud, error copy says what is not wrong ("your key is fine").
- Careful by construction: the landing page states "Deliberately conservative, on purpose"; helplines (Tele-MANAS 14416, KIRAN 1800-599-0019) sit in the shell footer; consent is separate per purpose.
- Motion with a reason: "Motion explains a change; it never decorates" (`motion.tsx`).
- Dense-but-friendly consoles: 12-14px text, 36-44px controls, rounded-xl everywhere, one-line rows with chevrons, shaped skeletons.

**Target audience:** Indian college students (the README states most are under 18), faculty, registrar/front-office staff on shared machines, parents/guardians, counsellors, recruiters verifying a passport, one superadmin. Baseline device: "720p Android" on 4G (`layout.tsx` viewport comment, README T20/T21, bundle budget 250 KB gzip).

**Brand rules (stated in code)**
1. No pink and no purple anywhere (`globals.css` header): every light tint of red is pink, so soft steps are warm stone (`--brand-soft #f6efe9`); the former violet Registrar accent became slate navy.
2. Gradient text is reserved for the single largest phrase on a page (`text-gradient` comment).
3. Colour is never the only signal (WCAG 1.4.1): every badge/chip states its meaning in words; `StatusChip` always pairs a glyph with a label.
4. No photographs of people or fake faces: avatars are initials on a hue derived from the name (`avatar.tsx`).
5. Illustration is drawn in code on design tokens, of the subject matter (`art.tsx`).
6. Cost/unit economics appear only in the superadmin portal (`admin/page.tsx` header).
7. Every foreground must clear 4.5:1 on surface, canvas and sunken (claim in `globals.css`; measured by me: true for all text tokens, not true for the `warn` badge, see Inconsistencies).
8. Dark mode: removed on purpose; single light scheme.

**Screens captured (this run):** `shots/01-landing-desktop.jpg`, `02-landing-products.jpg`, `03-pilot-mobile.jpg`, `04-maestro-console.jpg`, `05-erp-students.jpg`, `06-student.jpg` (data in 03-06 is fictitious mock data; the pages' real API was not run).

## Tokens

All tokens live in `apps/web/src/app/globals.css` (Tailwind v4 CSS-first; there is no `tailwind.config`). Contrast numbers are measured by me with the WCAG formula against `--surface #ffffff` unless noted.

### Colour: surfaces, lines, text (`:root`, lines 81-91)

| token | value | role | contrast on surface |
|---|---|---|---|
| `--canvas` | `#f9f8f7` | page background | n/a |
| `--surface` | `#ffffff` | card/panel | n/a |
| `--raised` | `#ffffff` | raised surface (currently identical to surface) | n/a |
| `--sunken` | `#f1efed` | inset wells, table header band, skeleton base, chips | n/a |
| `--line` | `#e7e3e0` | hairline border | n/a |
| `--line-strong` | `#cec8c4` | input and ghost-button border | n/a |
| `--ink` | `#1a1715` | primary text; solid primary button | 17.84 |
| `--muted` | `#5c5551` | secondary text | 7.31 |
| `--faint` | `#6c645f` | tertiary text, hints | 5.79 |

### Colour: brand and product accents

| token | value | role | note |
|---|---|---|---|
| `--brand` | `#ab1f24` | primary highlight, focus ring, links | 7.11 on surface; white on it 7.11 |
| `--brand-soft` | `#f6efe9` | tint/chip/hover (warm stone, not pink) | brand on it 6.24 |
| `--maroon` | `#731318` | dark end of gradient, `bad` badge text | 11.44 |
| brand ramp (`@theme`) | 50 `#f6efe9`, 100 `#eeded6`, 200 `#dcbcb2`, 400 `#bf5449`, 500 `#b8232a`, 600 `#ab1f24`, 700 `#8c181d`, 800 `#731318`, 900 `#5a0f13` | fills/gradients (500+ carry white at 4.5:1) | no 300 step; ramp is literal, not var-driven |
| `--teach` / `-soft` / `-fill` / `--on-teach` | `#0f766e` / `#e2f4f1` / `#0f766e` / `#ffffff` | Maestro, success-like actions, switch ON | 5.47 |
| `--proof` / `-soft` | `#a4530b` / `#fbf0e0` | Compass/passport, amber-brown | 5.50 |
| `--office` / `-soft` | `#1f3a5c` / `#e8edf3` | Registrar/admin, slate navy | 11.55 |
| `--viz-series` | `#1f6ac4` | heatmap series | 5.36 (comment: darkened from `#2a78d6`, 3.93 on sunken) |

### Colour: status and dataviz (literals, not tokens)

| use | value | where |
|---|---|---|
| success chip | text `emerald-700` on `emerald-500/12` | `Badge good`, `Pill good` (53 emerald class uses repo-wide) |
| warning chip | text `amber-700` on `amber-500/14` | `Badge warn`; measured 3.99:1 at 11px (fails 4.5) |
| bad chip (Badge) | text maroon on `#f7e9e6`, ring `maroon/30` | defined, never used (9.67:1) |
| bad chip (Pill) | text `red-700` on `red-600/12` | the one actually used |
| info chip | `--brand` on `--brand-soft` | both |
| neutral chip | `--muted` on `--sunken` | both |
| `VIZ.status` | good `#0ca30c`, warning `#fab219`, serious `#ec835a`, critical `#d03b3b` | `StatusChip` glyph colour (glyph contrast 3.35/1.83/2.64/4.80 on surface) |
| delta text | good `#006300`, bad `#d03b3b` | `StatTile` |
| `VIZ.seriesLight` / `seriesDark` | `#2a78d6` (4.42) / `#3987e5` (unused) | sparkline, meter |
| meter track / sparkline history | `#cde2fb` / `#c3c2b7` | `viz.tsx` |
| heatmap | alpha `0.14 + v*0.86` of `--viz-series`; no-data hatch `rgba(137,135,129,0.18)`; weak-cell label `#0b0b0b` | `MasteryHeatmap` |
| avatar pairs (bg/fg/ring) | brick `#f6e3df/#8c2f22/#eccdc6`; emerald `#d1fae5/#065f46/#a7f3d0`; amber `#fef3c7/#92400e/#fde68a`; slate `#e2e8f0/#334155/#cbd5e1`; cyan `#cffafe/#155e75/#a5f3fc`; stone `#eee7e2/#57534e/#e0d8d2`; orange `#ffedd5/#9a3412/#fed7aa`; green `#dcfce7/#166534/#bbf7d0` | `avatar.tsx` |
| chart series (categorical) | none: single-series by rule | `viz.tsx` header |

### Typography

| property | value | source |
|---|---|---|
| display family | Space Grotesk 500/600/700, subsets latin, `display: swap`, CSS var `--font-display`, fallback ui-sans-serif/system-ui | `layout.tsx` |
| body family | `ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, "Noto Sans", "Noto Sans Kannada", sans-serif` (no webfont; Kannada relies on installed system font) | `globals.css` body |
| mono | Tailwind default `font-mono` (21 uses): IDs, receipt/admission numbers, nonces, admin key input | components |
| scale (named Tailwind) | text-xs 134 uses (12px), text-sm 128 (14px), text-lg 8, text-xl 5, text-2xl 8, text-3xl 4, text-base 4 | grep |
| scale (arbitrary) | `text-[11px]` x32, `[10px]` x6, `[9px]` x2, `[13px]`, `[0.95rem]` x2, `[1.05rem]`, `[1.75rem]` x2, `[2.1rem]`, `[2.7rem]`, `[3.6rem]` | grep |
| hero h1 | 2.7rem mobile / 3.6rem sm+, weight 700, leading 1.03, tracking -0.04em, `text-balance`; measured 57.6px/59.3px, -2.3px | `page.tsx` |
| page h1 (consoles) | text-2xl or 3xl bold (PageHeader: 3xl / 2.1rem); ERP 1.75rem | pages |
| h2/h3 | display face, tracking -0.024em, card titles 15-16px semibold | `globals.css` |
| eyebrow | 11px (0.6875rem), 600, +0.09em, uppercase, `--muted` | `@utility eyebrow` |
| field label | 11px semibold uppercase `tracking-wider` muted | `erp-kit` |
| weights | semibold 138 uses, medium 60, bold 16, normal 3 | grep |
| line height | `leading-relaxed` (1.625) for body copy; hero 1.03 | components |
| numerals | `tabular-nums` on figures/tables; display face for big numbers | `ui.tsx`, `viz.tsx` |
| PDF type | Helvetica / Helvetica-Bold; title 20pt, subtitle 12pt, rows 10pt, strong 12pt, note 8pt | `documents.ts` |

### Spacing, layout and density

| item | value |
|---|---|
| spacing scale | Tailwind default 4px steps; no custom spacing tokens |
| card padding | `p-5` consoles, `p-6`/`sm:p-8` marketing; panel header `px-5 py-3.5` |
| vertical rhythm | `space-y-20` landing, `space-y-8` console pages, `space-y-5` inside panels; grids `gap-4`/`gap-5` |
| page frame | `main`: `max-w-6xl` (72rem), `px-4 py-10 sm:py-12`; ERP breakout `w-[min(100%,88rem)]`; Pilot `max-w-2xl` with `h-[calc(100vh-13rem)]`; login cards `max-w-sm`; hero `max-w-3xl` |
| touch targets | `min-h-11` (44px) x8 for primary CTAs and login; `min-h-12` (48px) x4 for chat composer and verify; `min-h-10` ERP buttons/fields; `min-h-9` search/filters; `min-h-6` (24px) footer links and sign-out |
| table density | cells `py-2.5 pr-4`, header 11px uppercase `tracking-wider` faint |
| z-index | 10 sticky sheet header, 20 sticky app header, 40 sheet overlay, 50 skip link |

### Radius, borders

| item | value |
|---|---|
| `--radius-card` | `1.25rem` (20px) via `.card` |
| controls and panels | `rounded-xl` 12px x68; `rounded-full` x42; `rounded-lg` x28; `rounded-2xl` x17; `rounded-md` x6; chat bubble tails `rounded-bl-md`/`rounded-br-md`; heatmap cell 4px; focus outline radius 0.6rem |
| borders | 1px `--line` default; inputs `--line-strong`; focus `border-brand` + `ring-2 ring-brand/15`; dashed `--line-strong` for empty/ no-flag boxes; badge `bad` `ring-1 ring-inset ring-maroon/30`; active rail item inset 2px bar `shadow-[inset_2px_0_0_0_currentColor]` |
| global focus | `:focus-visible` 2px solid `--brand`, offset 2px |

### Shadows and elevation

| token | value |
|---|---|
| `--shadow-xs` | `0 1px 2px -1px rgb(26 23 21 / 0.08)` |
| `--shadow-sm` | `0 1px 2px -1px rgb(26 23 21 / 0.06), 0 2px 6px -2px rgb(26 23 21 / 0.05)` |
| `--shadow-md` | `0 2px 4px -2px rgb(26 23 21 / 0.06), 0 8px 20px -8px rgb(26 23 21 / 0.12)` |
| `--shadow-lg` | `0 4px 8px -4px rgb(26 23 21 / 0.07), 0 18px 40px -16px rgb(26 23 21 / 0.18)` |
| `.card` | `shadow-sm` + `0 1px 0 0 rgb(255 255 255 / 0.9) inset` |
| `.card-lift:hover` | `translateY(-3px)`, `shadow-lg`, border `--line-strong` |
| `glow-brand/teach/proof/office` | `0 1px 2px rgb(26 23 21 / 0.1), 0 10px 22px -10px color-mix(in srgb, <accent> 62%, transparent)` |
| `halo` | `0 0 0 1px brand 14%, 0 0 0 6px brand 6%` |
| sheet | Tailwind `shadow-2xl`; app bar `shadow-sm`; counts: shadow-sm x17, shadow x14, shadow-lg x4, shadow-md x2 |

### Motion

| item | value |
|---|---|
| easing | `cubic-bezier(0.22, 1, 0.36, 1)` (one soft ease-out; a few `ease`/`ease-out`/`ease-in-out` stragglers) |
| durations | press 0.14s; hover/feedback 0.16-0.18s; fade 0.3s; rise 0.32s (stagger 0.34s); reveal 0.42s; grow 0.62s; CountUp 750ms (JS); flash 0.9s; shimmer 1.4s loop |
| stagger | CSS `.stagger > *:nth-child(2..6)` 0.05s steps; React `Stagger` 45ms steps |
| keyframes | `rise` (translateY 8px + fade), `fade-in`, `shimmer`, `flash-ok` (teach 20% wash), `grow-x` |
| stated rule | "180ms feedback, 320ms entrance, 900ms acknowledgement ... nothing over 600ms" (the 620/750/900ms values contradict the last clause) |
| reduced motion | one `@media (prefers-reduced-motion: reduce)` block: disables rise/stagger/shimmer/flash/grow/fade, makes `.motion-reveal` visible, no lift/press transform; `useReducedMotion()` for `CountUp`. Gaps: `animate-bounce` typing dots, `animate-spin`, `scroll-behavior: smooth`, `scrollIntoView({behavior:"smooth"})` |

### Breakpoints

Tailwind v4 defaults (sm 40rem/640px, md 48rem, lg 64rem/1024px, xl 80rem, 2xl 96rem); real usage is mobile-first with `sm:` x50, `lg:` x45, `md:` x3 (landing moments only). The ERP rail switches at `lg`; the nav wordmark appears at `sm`.

## Theming mechanism

- Single light scheme. `:root { color-scheme: light; --canvas ...; --ink ...; --brand ... }` holds the roles; `@theme { --color-canvas: var(--canvas); ... }` exposes them to Tailwind v4 utilities (`bg-surface`, `text-muted`, `border-line`, `bg-brand-soft`, `text-teach`), so a runtime override of the variable re-themes every utility that uses a semantic token.
- Not variable-driven: the brand ramp `--color-brand-50..900` (literal hex in `@theme`), status colours (raw Tailwind `emerald/amber/red/teal/slate` classes: 53/31/31/4/5 occurrences), dataviz hexes in TSX (`#2a78d6` x4), avatar palette, diagram SVGs.
- Custom utilities via `@utility` (`card`, `card-lift`, `glass`, `eyebrow`, `rule-soft`, `text-gradient`, `glow-*`, `halo`, `pressable`, `row-hover`) plus plain classes (`.motion-*`, `.stagger`, `.animate-rise`).
- Per-product accent: typed `Accent` prop mapped to class strings (`ACCENT_TEXT`, `ACCENT_CHIP`, `LinkButton` fills) and inline `style={{ background: 'var(--' + accent + ')' }}` for bars/icon tiles.
- `--font-display` is declared both by `next/font` (class on `<html>`) and in `@theme` as `var(--font-display), ...`; it works only because the next/font class wins the cascade. Measured: h1/h2 computed `font-family` ends with a duplicated fallback list.
- No `data-theme`, no `next-themes`, no theme toggle, no tokens package; the mobile app does not share tokens (it hard-codes Tailwind stone greys).
- History: an earlier warm-paper scheme with a full dark mode was removed because "every colour had to be chosen twice and checked twice, and the two schemes drifted". Leftover references to dark mode remain in comments and `VIZ.seriesDark`.

## Component inventory

Generality: 1 = repo-specific, 5 = drop into any app. "a11y" lists what is actually implemented. Paths are under `apps/web/src/` unless noted.

| component | path | props / variants | states | a11y handling | deps | gen. |
|---|---|---|---|---|---|---|
| `Eyebrow` | `components/ui.tsx` | `icon`, `accent` brand/teach/proof/office | static | icon `aria-hidden` | lucide-react | 4 |
| `PageHeader` | `components/ui.tsx` | `eyebrow`, `icon`, `accent`, `title`, `lede`, `action` | static | semantic `<header>`, `<h1>` | lucide-react | 4 |
| `Card` | `components/ui.tsx` | `title`, `hint`, `icon`, `accent`, `action`, `as` section/div/article, `className` | static | `<section>`; no `aria-labelledby` | lucide-react | 5 |
| `SectionTitle` | `components/ui.tsx` | `children`, `sub` | static | `<h2>` | none | 3 |
| `Badge` | `components/ui.tsx` | `tone` neutral/good/warn/bad/info | static | words carry meaning; `warn` fails 4.5:1 | tailwind | 5 |
| `LinkButton` | `components/ui.tsx` | `href`, `variant` primary/secondary, `accent` x4 | hover, `pressable` active | 44px min height | next/link | 4 |
| `Figure` | `components/ui.tsx` | `value`, `label`, `hint`, `accent` | static | none | none | 4 |
| `useErpCall` | `components/erp-kit.tsx` | `(adminKey) => call<T>(path, init) => T or null` | n/a | n/a | react | 2 |
| `inr()` | `components/erp-kit.tsx` | number to `₹` + en-IN grouping | n/a | n/a | Intl | 4 |
| `Panel` | `components/erp-kit.tsx` | `title`, `hint`, `icon`, `actions`, `className` | static | `<section>`, `<h2>` | lucide-react | 4 |
| `Field` | `components/erp-kit.tsx` | `label`, `icon`, `hint` + input props | focus ring, disabled | label wraps input; no error/aria-invalid | lucide-react | 4 |
| `SelectField` | `components/erp-kit.tsx` | `label`, `icon` + select props | focus | label wraps select | lucide-react | 4 |
| `SearchBox` | `components/erp-kit.tsx` | `value`, `onChange`, `placeholder`, `count` | focus | `type=search`, `aria-label` | lucide-react | 4 |
| `Button` | `components/erp-kit.tsx` | `variant` primary/ghost/danger, `busy`, `icon` | hover, active press, disabled 40%, busy spinner | native button; no `aria-busy` | lucide-react | 4 |
| `Table`/`Row`/`Cell` | `components/erp-kit.tsx` | `head: string[]`, `flash` | hover tint, flash on change | `th scope=col`; no caption/sort | tailwind | 4 |
| `Pill` | `components/erp-kit.tsx` | `tone` x5 | static | words carry meaning | tailwind | 3 |
| `Empty` | `components/erp-kit.tsx` | `art`, `action`, children | motion-fade | decorative art `aria-hidden` | art.tsx | 4 |
| `LoadingRows` | `components/erp-kit.tsx` | `rows` | shimmer | `role=status aria-label=Loading` | motion.tsx | 4 |
| `useForm` | `components/erp-kit.tsx` | `(initial) => values,set,reset,setValues` | n/a | n/a | react | 3 |
| `useReducedMotion` | `components/motion.tsx` | none | n/a | honours media query live | react | 5 |
| `Reveal` | `components/motion.tsx` | `delay`, `as`, `className` | hidden to shown once | content visible under reduced motion | IntersectionObserver | 5 |
| `Stagger` | `components/motion.tsx` | `step` ms | enter | none needed | react | 4 |
| `CountUp` | `components/motion.tsx` | `value`, `format`, `duration` | 0 to value on first view | tabular-nums; instant under reduced motion | rAF | 5 |
| `Skeleton`/`SkeletonRows` | `components/motion.tsx` | `className`, `rows` | shimmer | `role=status`, `aria-hidden` blocks | none | 5 |
| `useFlashOnChange` | `components/motion.tsx` | `dependency` | 900ms flash | none | react | 4 |
| `Spinner` | `components/motion.tsx` | `className` | spin | `aria-hidden` | none | 4 |
| `StatTile` | `components/viz.tsx` | `label`, `value`, `delta`, `deltaGood`, `trend`, `hint`, `icon`, `count`, `suffix` | lift on hover, count-up | icon hidden; delta text coloured + words | lucide-react | 5 |
| `Sparkline` | `components/viz.tsx` | `points: number[]` (12) | static | `aria-hidden`; no text alternative | none | 4 |
| `MasteryHeatmap` | `components/viz.tsx` | `units`, `rows[{name, values}]` | fade-in by row, hatched null | table semantics, `th scope`, title tooltips; scroll region not focusable | avatar | 3 |
| `StatusChip` | `components/viz.tsx` | `status` x4, `label` | static | glyph + label | none | 5 |
| `Meter` | `components/viz.tsx` | `value` 0-1, `label` | static | `role=meter`, `aria-valuenow/min/max` | none | 5 |
| `Avatar`/`Person`/`AvatarStack` | `components/avatar.tsx` | `name`, `size` xs/sm/md/lg, `ring`; `meta`; `names`, `max` | static | avatar `aria-hidden` with `title`; name text beside it | none | 5 |
| `CampusScene` | `components/art.tsx` | `className` | static | `aria-hidden` | none | 2 |
| `EmptyArt` | `components/art.tsx` | `kind` students/money/books/calendar/inbox/search | static | `aria-hidden` | none | 4 |
| `RuledPaper` | `components/art.tsx` | `className` | static | `aria-hidden` | none | 3 |
| `MarkdownLite` | `components/markdown.tsx` | `text` | static | semantic p/ul/ol/blockquote/figure; img `alt`+lazy | none | 4 |
| `SessionBar` | `components/session-bar.tsx` | none (reads `/api/auth/me`) | signed-out renders nothing, busy | button with text; icon hidden | lucide-react | 4 |
| `SsoButton` | `components/sso-button.tsx` | `label` | closed/open popover | `aria-expanded`, `role=status` message | none | 2 |
| `AuditTrail` | `components/audit-trail.tsx` | `adminKey` | loading, error, empty, loaded | `sr-only` labels on filters, `role=alert`, `<time dateTime>` | lucide-react | 3 |
| `StudentRecord` | `components/student-record.tsx` | `studentId`, `adminKey`, `call`, `onClose` | loading, missing, loaded | `role=dialog aria-modal aria-label`, Esc closes; no focus trap/return | lucide-react | 3 |
| `MaestroOverview` | `components/maestro-overview.tsx` | none | loading, empty, loaded per section | `aria-labelledby` sections, status chips | viz, avatar | 2 |
| `MaestroLive` | `components/maestro-live.tsx` | none | idle/opened/scanned/closed | ordered list steps | lucide-react | 2 |
| `useDemoRole`/`useDemoStudent` | `components/use-demo-role.ts` | role | session/unavailable | n/a | react | 1 |
| Chat thread | `app/pilot/page.tsx` | page-local | empty, busy dots, abstained, error text | `aria-live=polite`, `role=tablist`, `role=status` mode badge, labelled input | lucide-react | 3 |
| Timetable grid | `app/erp/panels.tsx` | `TimetablePanel` | empty cell dashed | `th scope=row` | none | 3 |
| Mobile chat screen | `apps/mobile/App.tsx` | none | busy | `accessibilityLabel`, `accessibilityRole` | expo, react-native | 1 |

Not present in the repo: dialog/modal primitive (only the sheet), tabs component (a `role=tablist` is hand-rolled twice), tooltip, toast, dropdown/menu, popover, command palette, date picker, wizard component, kanban, breadcrumbs, pagination, toggle/switch component (role=switch buttons hand-rolled in 3 pages), checkbox/radio components, chart wrappers beyond the primitives above.

## Layouts and page templates

| template | where | structure |
|---|---|---|
| App shell | `app/layout.tsx` | skip link; sticky floating glass top bar (logo tile, 5 links, session slot) inside `px-3 pt-3`; `main#main` `max-w-6xl`; footer with blurb, "Consoles" links, "In distress?" helplines. No sidebar, no bottom nav, no mobile menu (links scroll horizontally). |
| Marketing landing | `app/page.tsx` | pill badge, balanced gradient h1, lede, 2 CTAs, campus art; proof figures row (4); product cards 2x2 with accent top bar; ladder chart card; 3 "moments"; principles `dl`; footer. Missing: pricing, FAQ, testimonials, CTA band. |
| Chat | `app/pilot/page.tsx` | title + mode badge row, scrolling card with empty-state hero (icon tile, copy, language tabs, 4 suggestions), thread, sign-in alert, composer. |
| Summary dashboard | `app/student`, `app/parent` | `PageHeader` + `stagger grid lg:grid-cols-2` of `Card`s + closing note strip. |
| Operator dashboard | `app/admin`, `components/maestro-overview.tsx` | StatTile rows, 2/3+1/3 grid sections, mono tables, toggle list, embedded audit trail. |
| Console with rail | `app/erp/page.tsx` | breakout width, header + action, grouped vertical rail (lg) / snap chip strip (below lg), module header, content panels; student detail as right sheet. |
| Gate (login) | `app/admin`, `app/erp` | centred `max-w-sm` card with icon tile, password input, error text. No username/password/SSO sign-in page; SSO is a button that explains it is pending. |
| Sub-page | `app/maestro/{grading,assessments,library}` | back link ("← Maestro"), h1 with emerald icon, lede, content (cards or stage machine). |
| Verification page | `app/passport/page.tsx` | split hero with sample card, verify form, result panel, 3 benefit cards. |
| List + detail | ERP Students tab to `StudentRecord` sheet | Table with clickable `Person` to slide-over detail. |
| Settings-like | `app/student/page.tsx` consent card | switch list; no general settings page. |
| Documents | `erp/documents.ts`, `compass/pdf.ts` | A4 letterhead: institution, subtitle, rule, label/value rows, footer note + signatory; passport with QR. |
| Error / empty / loading | none as routes | No `loading.tsx`, `error.tsx`, `not-found.tsx`, no Suspense; loading/empty/error are inline per component (see Inconsistencies). The proxy returns JSON 502 with plain-language detail. |
| Missing | n/a | onboarding, billing/pricing, settings, notifications centre, search page, 404. |

## UX patterns

**Forms and validation.** Labelled fields with uppercase 11px labels; native `required`, `type=number min max`, `type=date`; submit disabled until minimum fields exist (`disabled={busy || !values.name}`); one shared `busy` flag per panel; success shown as an emerald flash banner (`animate-rise rounded-xl border border-emerald-500/35 bg-emerald-500/10`); errors as `role=alert` text-xs red-700. No inline per-field validation, no `aria-invalid`/`aria-describedby`, no schema validation on the client, and failures are swallowed (helpers return `null`; `addEnquiry` resets the form regardless of outcome).

**Optimistic vs reload.** Optimistic only for the tutor feedback thumbs (state set before the POST, fire-and-forget). Everything else is write, then reload the list, then flash. Polling: attendance sync every 4s.

**Loading.** Shaped skeletons (`SkeletonRows`, `LoadingRows`, shimmer 1.4s, reduced-motion static) in some places; plain `Loading…` text or `<Empty>Loading…</Empty>` in many others (34 "Loading" strings).

**Empty states.** Art + one-sentence "what belongs here and how to fill it" (ERP `Empty`); dashed bordered boxes (counsellor, grading); plain text (maestro queues). Copy points at the next action with a link.

**Toasts.** None. Feedback is inline banners, row flash (`useFlashOnChange`), `role=status` popovers.

**Destructive actions.** `window.confirm` only for consent revocation (student, parent pages); reject/admit application, return book, approve/reject leave, kill-switch flips and payroll runs have no confirmation (kill-switch and rejections are audited server-side instead). The `Button` `danger` variant exists but is unused.

**Keyboard.** Skip link, global `:focus-visible` ring, form Enter-submit, Esc closes the student sheet. No shortcuts, no command palette, no focus trap, no roving tabindex in the hand-rolled tablists.

**Mobile.** 720p Android baseline; mobile-first classes; horizontal snap strip for the 11-module ERP rail; 44-48px primary targets; `pressable` press nudge "so a tap feels physical on Android"; wrapping legends and `min-w-0` fixes after overflow bugs; chat input at 48px. Not present: bottom nav, drawers, mobile nav menu. Measured at 390px: no horizontal page overflow on any of 9 routes, but the top nav row scrolls and clips "Passport".

**Accessibility measures (documented and measured).** Skip link, landmarks, `lang=en`, `role=meter`, `aria-live=polite` thread, `role=switch aria-checked`, `sr-only` labels, 24px minimum targets, never-colour-alone chips, table fallbacks for charts, `scope` attributes, `dl` structure fixed. Gate: `check-a11y.mjs` (axe WCAG 2.2 AA; not in CI). My axe run (measured): 1280px: 0 violations on 8 of 9 routes, 1 contrast failure on `/student` (`Badge warn` 3.99:1); 390px: `link-name` on the logo link on every route, `scrollable-region-focusable` on the heatmap, plus the same contrast failure.

**Performance.** `next/font` with `display: swap`; art and charts are inline SVG (no requests); `loading="lazy"` on markdown images; static landing as a server component; gzip first-load JS budget 250 KB in CI; runtime proxy route `force-dynamic`. No image optimisation needed (no photos).

## Content and copy

- **Voice:** warm, direct, second person, short declaratives, em-dash rhythm, contractions, quiet confidence. Examples: "Every student gets a tutor. Every teacher gets their Saturdays back." / "Stuck at 11pm before an exam? Ask in English or ಕನ್ನಡ" / "Nothing reaches a student until you confirm it."
- **Microcopy rules (inferred, consistent):** never a blank screen or a spinner that ends in nothing; say what is wrong and what is not ("Your key may be fine — try again in a moment"); empty states explain how to fill them; blocked actions offer a next step; labels name AI involvement; stubs state their status honestly; CTA verbs are specific ("Ask Pilot a doubt", "Confirm 6/8", "Release as 7/8", "Acknowledge — I'll take it from here").
- **Typographic conventions:** `·` as metadata separator, `→` on link CTAs, `…` for loading and placeholders, curly quotes around quoted questions, `≈`, `≤`, `≥` in claims, lower-case `pm/am` in marketing times, small-caps-like uppercase eyebrows.
- **Terminology:** products Pilot (tutor), Maestro (faculty), Compass (passport; route `/passport`), Registrar (ERP; page still says "ERP · registrar console"); "faculty", "teacher", "lecturer" (gateway) and "Prof." used interchangeably; "doubt" for a student question (Indian English); "Superadmin"; "ward" for a guardian's child.
- **Banned words:** none documented. Brand constraints are visual (no pink/purple) and behavioural (no biometrics, no unendorsed claims).
- **Numbers and money:** `₹` + `toLocaleString("en-IN")` with `Math.round` (lakh grouping, no decimals) via `inr()`; unit-economics `₹0.086` (3dp); percentages as rounded integers; `tabular-nums`; PDFs print `Rs.` because Helvetica lacks the rupee glyph.
- **Dates and times:** audit rows `toLocaleString("en-IN", {day:"2-digit", month:"short", hour:"2-digit", minute:"2-digit"})`; receipts `toLocaleString("en-IN")`; tables often show raw ISO (`slice(0,10)`); local ISO date via `Intl.DateTimeFormat("en-CA")`; payroll month from `toISOString().slice(0,7)` (UTC, a bug).
- **Safety copy:** Tele-MANAS 14416 and KIRAN 1800-599-0019 appear in the footer, counsellor console, API constants and gateway.
- **Metadata:** title `Vidhyaashram AI — every student gets a tutor`, template `%s · Vidhyaashram AI` (dead: no page exports metadata), OG locale `en_IN`.

## Localisation

- Languages: English and Kannada (Kannada script) at launch; Hindi "next" (landing copy). Kannada appears in Pilot suggestions, gateway messages (abstention, rate limit, degraded, killed, tutor and generic fallbacks), the distress classifier patterns and demo seeds.
- Mechanism: none at UI level. No i18n library, no locale routing, `<html lang="en">` fixed, UI strings hard-coded English; only `SUGGESTED: Record<"en"|"kn", string[]>` in `pilot/page.tsx` and server `dict[lang]` tables with `_msg(table, language)` falling back to English (`cascade.py`, `guardrails.py`). Preferred language is stored server-side per student (platform lens).
- Fonts: `Noto Sans Kannada` is named in the body stack but never loaded (no `@font-face`, no `next/font`); rendering depends on installed system fonts. In my render the Kannada word in the Pilot header used a fallback glyph set (screenshot 03).
- Script handling: `initialsOf` strips non-letters with `\p{L}`, which also removes Indic vowel signs (category Mc/Mn), so initials for Kannada names can lose marks; no per-node `lang` attribute (WCAG 3.1.2); no RTL concerns.
- Formats: en-IN number grouping, `en_IN` OG locale, INR only.

## Inconsistencies

1. **Two button systems plus inline buttons.** `LinkButton` (gradient, 44px, text-sm) vs `Button` (solid ink, 40px, text-xs); 34 raw `<button>` tags with inline classes; primary-action colour varies by page (ink, teach fill, brand gradient, amber-600, red-700); `Button danger` unused.
2. **Two badge systems.** `Badge` (11px) vs `Pill` (10px) with different `bad` skins; the carefully designed `Badge bad` (maroon + ring) is never used; about 20 more inline chips.
3. **Raw palette drift.** Success/warning/danger have no tokens: emerald (53), amber (31), red (31), teal (4), slate (5) classes beside the semantic tokens. Header claim "every foreground clears 4.5:1" is false for `Badge warn` (measured 3.99:1, axe fail on `/student`). Danger red-700 competes with brand red.
4. **Three blues in dataviz.** `#2a78d6` hard-coded in Sparkline/Meter/delta, `--viz-series #1f6ac4` in the heatmap, `#cde2fb` track; `VIZ.seriesLight` and the token disagree; `seriesDark` is dead.
5. **Dark-mode remnants.** Comments in `viz.tsx`, `art.tsx`, `check-a11y.mjs` still claim light+dark; `VIZ.seriesDark` unused.
6. **Stale indigo and stone palettes.** `app/icon.svg` favicon is indigo `#4f46e5` while the brand is red; all three `public/diagrams/*.svg` use indigo `#4f46e5/#eef2ff/#c7d2fe`; the mobile app hard-codes Tailwind stone greys with no brand colour, so mobile and web look unrelated.
7. **Four loading patterns and three empty patterns.** Shaped skeletons; `<Empty>Loading…</Empty>` (shows empty-state art while loading, 30+ times in ERP panels); bare `Loading…` text; dashed-border boxes vs art vs plain text for empties.
8. **Heading drift.** `PageHeader` is used by 2 of 12 pages; others hand-roll eyebrow + h1 at text-2xl, 3xl, 1.75rem or 2.1rem; sub-page headers differ again (emerald icon + h1).
9. **Surface drift.** `.card` vs repeated `rounded-2xl border border-line bg-surface p-5 shadow-sm` (maestro-overview, counsellor, assessments) which lacks the inset highlight.
10. **Unsystematic type scale.** 10 arbitrary sizes, sub-12px text in about 40 places (`text-[11px]` x32, `[10px]`, `[9px]`), no named scale.
11. **Accessibility gaps despite a documented gate.** `check:a11y` is not in `.github/workflows/ci.yml` (only the bundle budget is) and tests 1280px only; measured at 390px: logo link has no accessible name below `sm` (icon `aria-hidden`, wordmark `hidden sm:inline`), heatmap scroller not keyboard-focusable. No `aria-invalid`, `aria-describedby`, `aria-busy`, `aria-sort`, `<caption>` anywhere. `StudentRecord` sets `aria-modal` but never moves focus (its comment says it does; no `.focus()` call exists in the repo) and has no trap or focus return. No `lang` on Kannada text. Reduced-motion block misses `animate-bounce`/`animate-spin`/smooth scroll.
12. **Silent failure.** `useErpCall`/`useDemoRole` return `null` on any error; panels reset forms and reload regardless (`addEnquiry`), so a failed write looks like success.
13. **Date/timezone.** `MaestroLive` correctly avoids `toISOString()`; `StaffPanel` still derives the payroll month from it (UTC); formats mix ISO slices, en-IN locale strings and an en-CA trick.
14. **Navigation.** Footer repeats nav items (Registrar twice, Passport twice) and links the "unlisted" superadmin console; no active-link state or `aria-current` in the top nav; mobile nav scrolls with no affordance (Passport clipped at 390px).
15. **Terminology drift.** Registrar vs ERP; Compass vs Passport; faculty vs teacher vs lecturer; "Superadmin".
16. **Dead/unused code and metadata.** Title template `%s · Vidhyaashram AI` is never used (all pages are client components and none exports metadata); no `loading.tsx`/`error.tsx`/`not-found.tsx`; `raised` token equals `surface`; no `brand-300`.
17. **MarkdownLite defect.** Paragraph lines are pushed trimmed and joined with `""`, so soft-wrapped lines fuse words ("line oneline two") (read from `markdown.tsx` line 46; not executed).
18. **Class-string noise.** `hover:text-ink hover:text-ink` x3, stray `text-muted /60`, `rounded` + `shadow` stacked twice, many `{" "}` JSX whitespace artefacts: signs of regex-driven edits; harmless but untidy.
19. **Token naming collision.** `--font-display` defined by next/font and by `@theme`; works only through cascade order.
20. **No UI tests.** The `test` script of `@vep/web` is an `echo`; no Storybook, visual regression or e2e; the PRD lists Playwright e2e and a full WCAG audit as unfinished Phase 3 gates.
21. **Demo coupling in UI.** Components embed persona strings ("demo · PUC-2 Accountancy", "Prof. Demo") and send the dev-only `x-sso-subject` header from client code.

## Module inventory

| id | category | paths | reuse | maturity | coupling | effort |
|---|---|---|---|---|---|---|
| `design-tokens-css-v4` | design-tokens-theme | `apps/web/src/app/globals.css`<br>`apps/web/postcss.config.mjs` | 5 | 4 | low | S |
| `product-accent-roles` | design-tokens-theme | `apps/web/src/components/ui.tsx`<br>`apps/web/src/app/globals.css`<br>`apps/web/src/app/page.tsx` | 3 | 3 | medium | S |
| `elevation-ink-shadows-glow` | design-tokens-theme | `apps/web/src/app/globals.css` | 4 | 4 | low | S |
| `motion-css-tokens` | design-tokens-theme | `apps/web/src/app/globals.css` | 5 | 4 | low | S |
| `motion-react-primitives` | ui-component | `apps/web/src/components/motion.tsx` | 5 | 4 | low | S |
| `page-atmosphere-glass` | design-tokens-theme | `apps/web/src/app/globals.css` | 3 | 3 | low | S |
| `display-typography-kit` | design-tokens-theme | `apps/web/src/app/layout.tsx`<br>`apps/web/src/app/globals.css` | 4 | 3 | low | S |
| `a11y-base-focus-skip-touch` | ui-component | `apps/web/src/app/globals.css`<br>`apps/web/src/app/layout.tsx` | 5 | 3 | low | S |
| `surface-card-page-header-kit` | ui-component | `apps/web/src/components/ui.tsx`<br>`apps/web/src/components/erp-kit.tsx` | 5 | 3 | low | S |
| `badge-pill-status-chip` | ui-component | `apps/web/src/components/ui.tsx`<br>`apps/web/src/components/erp-kit.tsx`<br>`apps/web/src/components/viz.tsx` | 5 | 3 | low | S |
| `button-kit` | ui-component | `apps/web/src/components/ui.tsx`<br>`apps/web/src/components/erp-kit.tsx` | 5 | 2 | low | S |
| `form-field-kit` | forms-validation | `apps/web/src/components/erp-kit.tsx` | 5 | 2 | low | M |
| `data-table-kit` | ui-component | `apps/web/src/components/erp-kit.tsx`<br>`apps/web/src/app/globals.css` | 5 | 3 | low | M |
| `empty-state-kit-art` | ui-component | `apps/web/src/components/art.tsx`<br>`apps/web/src/components/erp-kit.tsx` | 4 | 3 | low | S |
| `initials-avatar-system` | ui-component | `apps/web/src/components/avatar.tsx` | 5 | 4 | low | S |
| `stat-tile-sparkline-meter` | analytics-reporting | `apps/web/src/components/viz.tsx` | 5 | 3 | low | S |
| `heatmap-matrix-chart` | analytics-reporting | `apps/web/src/components/viz.tsx` | 3 | 3 | medium | S |
| `floating-glass-app-shell` | app-shell-desktop-mobile | `apps/web/src/app/layout.tsx` | 5 | 3 | low | S |
| `grouped-rail-console-shell` | layout-page-template | `apps/web/src/app/erp/page.tsx` | 4 | 3 | medium | M |
| `detail-sheet-slide-over` | ui-component | `apps/web/src/components/student-record.tsx` | 4 | 2 | medium | M |
| `key-login-card` | layout-page-template | `apps/web/src/app/admin/page.tsx`<br>`apps/web/src/app/erp/page.tsx` | 3 | 3 | low | S |
| `session-bar-user-chip` | app-shell-desktop-mobile | `apps/web/src/components/session-bar.tsx` | 4 | 3 | medium | S |
| `landing-marketing-sections` | content-seo-marketing | `apps/web/src/app/page.tsx`<br>`apps/web/src/components/ui.tsx` | 4 | 3 | medium | M |
| `answer-routing-ladder-chart` | analytics-reporting | `apps/web/src/app/page.tsx` | 2 | 2 | high | S |
| `chat-thread-ui` | ui-component | `apps/web/src/app/pilot/page.tsx` | 4 | 3 | medium | M |
| `markdown-lite-renderer` | ui-component | `apps/web/src/components/markdown.tsx` | 4 | 3 | low | S |
| `consent-switch-list` | ui-component | `apps/web/src/app/student/page.tsx`<br>`apps/web/src/app/parent/page.tsx` | 3 | 3 | medium | S |
| `audit-trail-viewer` | admin-console | `apps/web/src/components/audit-trail.tsx` | 4 | 3 | medium | M |
| `ops-dashboard-kill-switches` | admin-console | `apps/web/src/app/admin/page.tsx` | 2 | 3 | high | M |
| `verify-credential-page` | domain-vertical | `apps/web/src/app/passport/page.tsx`<br>`apps/web/src/app/verify/[id]/route.ts` | 2 | 3 | high | M |
| `human-in-loop-review-card` | ui-component | `apps/web/src/app/maestro/grading/page.tsx`<br>`apps/web/src/app/maestro/assessments/page.tsx`<br>`apps/web/src/app/maestro/library/page.tsx` | 3 | 3 | high | M |
| `stepper-live-flow` | ui-component | `apps/web/src/components/maestro-live.tsx` | 2 | 2 | high | S |
| `timetable-grid` | ui-component | `apps/web/src/app/erp/panels.tsx` | 3 | 3 | medium | S |
| `crud-panel-pattern` | admin-console | `apps/web/src/app/erp/panels.tsx`<br>`apps/web/src/app/erp/page.tsx`<br>`apps/web/src/components/erp-kit.tsx` | 4 | 3 | medium | L |
| `locale-format-helpers` | other | `apps/web/src/components/erp-kit.tsx`<br>`apps/web/src/components/audit-trail.tsx`<br>`apps/web/src/components/maestro-live.tsx`<br>`apps/api/src/modules/erp/documents.ts` | 4 | 3 | low | S |
| `pdf-letterhead-documents` | documents-pdf-export | `apps/api/src/modules/erp/documents.ts`<br>`apps/api/src/modules/compass/pdf.ts` | 4 | 3 | medium | M |
| `csv-export-formula-safe` | documents-pdf-export | `apps/api/src/modules/erp/documents.ts`<br>`apps/web/src/app/erp/page.tsx` | 4 | 4 | low | S |
| `axe-wcag-gate` | testing-qa | `apps/web/scripts/check-a11y.mjs` | 5 | 3 | low | S |
| `bundle-budget-gate` | testing-qa | `apps/web/scripts/check-bundle-budget.mjs`<br>`.github/workflows/ci.yml` | 4 | 3 | low | S |
| `next-runtime-api-proxy` | app-shell-desktop-mobile | `apps/web/src/app/api/[...path]/route.ts`<br>`apps/web/src/app/verify/[id]/route.ts` | 4 | 3 | low | S |
| `microcopy-honesty-patterns` | content-seo-marketing | `apps/ai-gateway/gateway/cascade.py`<br>`apps/ai-gateway/gateway/guardrails.py`<br>`apps/web/src/app/pilot/page.tsx`<br>`apps/web/src/components/sso-button.tsx`<br>`apps/web/src/components/audit-trail.tsx` | 4 | 3 | low | S |
| `bilingual-message-tables` | other | `apps/ai-gateway/gateway/cascade.py`<br>`apps/ai-gateway/gateway/guardrails.py`<br>`apps/web/src/app/pilot/page.tsx` | 3 | 2 | low | M |
| `mobile-rn-chat-scaffold` | app-shell-desktop-mobile | `apps/mobile/App.tsx`<br>`apps/mobile/app.json`<br>`apps/mobile/README.md` | 2 | 1 | medium | M |
| `explainer-svg-diagrams` | domain-vertical | `apps/web/public/diagrams/goodwill-flow.svg`<br>`apps/web/public/diagrams/wdv-vs-slm.svg`<br>`apps/web/public/diagrams/cashflow-buckets.svg` | 1 | 2 | high | S |
| `campus-scene-illustration` | ui-component | `apps/web/src/components/art.tsx` | 2 | 3 | high | S |
| `card-grid-dashboard-template` | layout-page-template | `apps/web/src/app/student/page.tsx`<br>`apps/web/src/app/parent/page.tsx`<br>`apps/web/src/app/admin/page.tsx` | 4 | 3 | medium | S |

## Module notes

Each note restates the module's summary, interface, external dependencies, what must change to make it generic, and the evidence behind its maturity score. Reuse = value in a different app; maturity = battle-testedness (no module scores 5: the web layer has no UI tests); coupling = entanglement with the school domain.

### `design-tokens-css-v4` — Semantic colour tokens (CSS variables bridged to Tailwind v4 @theme)
- What: Colour roles as CSS custom properties on :root (canvas, surface, raised, sunken, line, line-strong, ink, muted, faint, brand, brand-soft, maroon plus teach/proof/office accents with -soft/-fill) bridged into Tailwind v4 through @theme (--color-x: var(--x)), so bg-surface / text-muted / border-line resolve at runtime. Every foreground is contrast-measured (ink 17.84, muted 7.31, faint 5.79 on surface; I re-computed them and they match).
- Interface: @theme --color-canvas|surface|raised|sunken|line|line-strong|ink|muted|faint|brand|brand-soft|brand-50..900|maroon|teach(-soft|-fill)|on-teach|proof(-soft)|office(-soft); :root --canvas ... --viz-series; --radius-card; utilities bg-surface text-ink border-line
- External: tailwindcss ^4.1.5 (lock 4.3.2), @tailwindcss/postcss ^4.1.5 (lock 4.3.2)
- To generalise: Swap the hex values; rename teach/proof/office to generic accent-1..3; add real success/warning/danger/info tokens (today these are raw Tailwind emerald/amber/red classes); add a :root[data-theme=dark] block; indirect the brand 50-900 ramp through variables like the rest.
- Evidence: Long header comment records contrast measurements and a prior dark scheme that drifted; scripts/check-a11y.mjs gate exists; demo deployed on Railway; my axe run found 0 violations on 8 of 9 routes at 1280px.

### `product-accent-roles` — Four-accent product colour identity (brand/teach/proof/office)
- What: Accent = 'brand'|'teach'|'proof'|'office' drives text colour, soft chip, white-safe gradient fill and a same-hue glow shadow for each product (Pilot red, Maestro teal, Compass amber-brown, Registrar navy). Dynamic top bars use style var(--${accent}). Rule: every fill must carry white text at 4.5:1 (amber-600 and teal-600 deliberately excluded).
- Interface: type Accent; ACCENT_TEXT, ACCENT_CHIP maps; LinkButton accent prop; utilities glow-brand|glow-teach|glow-proof|glow-office
- External: tailwindcss
- To generalise: Rename to semantic slots (primary/secondary/tertiary/neutral) and generate the maps from a token list so a new app can register N accents; keep the white-text 4.5:1 check.
- Evidence: Contrast ratios documented in comments and re-verified by me (teach 5.47, proof 5.50, office 11.55).

### `elevation-ink-shadows-glow` — Ink-tinted elevation scale, card surface and coloured glows
- What: Shadows tinted with the ink colour (rgb(26 23 21 / a)) in four steps (xs-lg), a .card utility (20px radius, 1px --line border, shadow-sm plus an inset 0 1px 0 white highlight), .card-lift hover (translateY(-3px) + shadow-lg), per-accent glow shadows via color-mix and a halo ring.
- Interface: @utility card | card-lift | glass | halo | glow-brand|teach|proof|office; vars --shadow-xs|sm|md|lg
- External: tailwindcss v4 @utility
- To generalise: Derive the shadow rgb from the ink token (color-mix) instead of the literal 26 23 21; expose radius and shadow step as tokens.
- Evidence: Used by about 35 card surfaces; rationale documented in comments; reduced-motion removes the lift.

### `motion-css-tokens` — Motion tokens and keyframes with reduced-motion contract
- What: One easing cubic-bezier(0.22,1,0.36,1), durations 0.14-0.18s feedback, 0.32-0.42s entrance, 0.62s grow, 0.9s flash, 1.4s shimmer. Keyframes rise, fade-in, shimmer, flash-ok, grow-x; classes .animate-rise, .stagger>* (nth-child delays to 6), .motion-reveal, .motion-shimmer, .motion-flash, .motion-grow, .motion-fade; @utility pressable (translateY(1px) scale(.985)) and row-hover. One @media (prefers-reduced-motion) block restores the final state.
- Interface: classes: animate-rise motion-rise stagger motion-reveal[data-shown] motion-shimmer motion-flash motion-grow motion-fade; utilities pressable row-hover card-lift
- External: none
- To generalise: Hoist durations and easing into --ease-out / --dur-* variables; add animate-bounce/animate-spin and scroll-behavior to the reduced-motion block (gaps found).
- Evidence: Rules documented in globals.css and motion.tsx; transform/opacity only; reduced-motion block present (gaps: Pilot typing dots use Tailwind animate-bounce, spinner uses animate-spin).

### `motion-react-primitives` — Reveal, Stagger, CountUp, Skeleton, flash-on-change, Spinner hooks
- What: Client primitives: useReducedMotion (matchMedia), Reveal (IntersectionObserver once, data-shown), Stagger (index-based delay), CountUp (easeOutCubic rAF count on first view, skips under reduced motion), Skeleton/SkeletonRows (role=status aria-label=Loading), useFlashOnChange (900ms row wash), Spinner for in-flight buttons.
- Interface: useReducedMotion(); <Reveal delay as className>; <Stagger step>; <CountUp value format duration>; <Skeleton className>; <SkeletonRows rows>; useFlashOnChange(dep); <Spinner>
- External: react
- To generalise: None needed beyond tokenising the 900/750/45ms numbers; add aria-busy to skeleton containers.
- Evidence: Used on landing, dashboards and ERP tables; degrades to plain content under reduced motion by design.

### `page-atmosphere-glass` — Ambient page background, glass layer and selection style
- What: Body background = three fixed radial colour washes (brand 13%, teach 10%, maroon 10% via color-mix) over a 52px graph-paper grid (ink 3%); @utility glass = canvas 72% + blur(16px) saturate(1.6); ::selection tinted brand 22%; headings tighter tracking (-0.024em, h1 -0.04em).
- Interface: body background-image stack; @utility glass; ::selection; h1,h2,h3 letter-spacing
- External: none
- To generalise: Make wash colours and grid size tokens; provide a plain-background opt-out for data-dense apps.
- Evidence: Visible in all screenshots; fixed attachment avoids scroll cost issues but is not performance-tested.

### `display-typography-kit` — Display face + body stack + eyebrow/gradient-text utilities
- What: Space Grotesk (500/600/700, latin, display swap, CSS variable --font-display) for headings and numerals; body is the system UI stack with Noto Sans Kannada named as a fallback; utilities eyebrow (11px/600/0.09em uppercase muted) and text-gradient (ink to brand to maroon, reserved for one phrase per page); tabular-nums on figures; font-mono for IDs.
- Interface: next/font/google Space_Grotesk({variable:'--font-display'}); @theme --font-display; .font-display; @utility eyebrow | text-gradient
- External: next/font/google, tailwindcss
- To generalise: Make the display family a parameter; self-host or add a real Kannada/Indic webfont (none is loaded); fix the --font-display name collision between next/font and @theme.
- Evidence: Computed styles verified in Chromium: h1 57.6px/59.3px weight 700 tracking -2.3px; h2 24px/32px weight 600; Space Grotesk loaded.

### `a11y-base-focus-skip-touch` — Accessibility base: focus ring, skip link, landmarks, 24px target floor
- What: Global :focus-visible 2px brand outline with 2px offset and 0.6rem radius; Skip to content link (sr-only until focus); semantic header/nav/main/footer with aria-labels; lang attribute; footer and sign-out targets forced to min-h-6 (WCAG 2.5.8) after a failing audit.
- Interface: :where(a,button,input,select,textarea,[tabindex]):focus-visible; <a href=#main> skip link; main#main
- External: none
- To generalise: Make outline colour a token; add per-page titles; fix logo link name on mobile.
- Evidence: Comment records first audit: 335 failing nodes across pages. My axe run still found logo link without a name below 640px and a non-focusable scroll region.

### `surface-card-page-header-kit` — Card, PageHeader, Eyebrow, SectionTitle, Figure, Panel
- What: Surface primitives: Card (title/hint/icon/accent/action, as section|div|article), PageHeader (eyebrow chip, h1 3xl/2.1rem, lede, action), Eyebrow, SectionTitle (centred h2 + sub), Figure (display-face number + label + hint), and ERP Panel (sunken header band with icon tile, actions slot, p-5 body).
- Interface: <Card title hint icon accent action as className>; <PageHeader eyebrow icon accent title lede action>; <Eyebrow>; <SectionTitle sub>; <Figure value label hint accent>; <Panel title hint icon actions>
- External: lucide-react ^1.25.0, tailwindcss
- To generalise: Unify Card and Panel; add aria-labelledby wiring between title and section; remove hard-coded office tint on Panel icon.
- Evidence: Used on student and parent pages and across 11 ERP modules; only 2 of 12 pages actually use PageHeader (others hand-roll).

### `badge-pill-status-chip` — Badge, Pill and StatusChip (tone chips, never colour alone)
- What: Tone chips: Badge (neutral|good|warn|bad|info, 11px, bad carries a ring so red-brand and overdue differ), Pill (same tones, 10px, different bad skin) and StatusChip (good|warning|serious|critical with glyph + label from the dataviz palette).
- Interface: <Badge tone>; <Pill tone>; <StatusChip status label>
- External: tailwindcss
- To generalise: Merge Badge and Pill into one component; add success/warning/danger tokens with 4.5:1 tints (amber-700 on amber/14 measured 3.99).
- Evidence: Documented WCAG 1.4.1 reasoning; but Badge.bad is never used and Pill.bad drifted to red-600/12; one axe contrast failure on the warn tone.

### `button-kit` — Buttons: LinkButton (gradient, accent) and Button (ink/ghost/danger, busy)
- What: LinkButton: 44px min-height, per-accent two-stop gradient with same-hue glow, secondary glass variant. Button: variant primary (ink on canvas)|ghost|danger, busy prop swaps icon for Spinner and disables, pressable press feedback. Two incompatible implementations plus 34 raw <button> tags with inline class strings across the app.
- Interface: <LinkButton href variant accent>; <Button variant busy icon ...button props>
- External: lucide-react, next/link
- To generalise: Merge into one Button with as=link|button, size sm|md|lg (40/44/48), variant primary|secondary|ghost|danger|accent; set one primary action colour.
- Evidence: Button danger variant is unused; primary action colour differs by page (ink, teach, brand gradient, amber-600, red-700).

### `form-field-kit` — Field, SelectField, SearchBox and useForm
- What: Label-wrapped inputs with uppercase 11px label, optional leading icon, hint line, min-h-10 rounded-xl border line-strong, focus border-brand + ring-brand/15; SelectField (native select); SearchBox (type=search, aria-label, 'N shown' counter); useForm generic string-state helper (values,set,reset).
- Interface: <Field label icon hint ...input>; <SelectField label icon>; <SearchBox value onChange placeholder count>; useForm(initial) => {values,set(key),reset,setValues}
- External: lucide-react
- To generalise: Add error prop with aria-invalid + aria-describedby, required marker, textarea/checkbox/radio/switch fields, schema validation (zod) and per-field async state.
- Evidence: No aria-invalid/aria-describedby anywhere in the repo; writes fail silently because fetch helpers return null (AdmissionsPanel resets the form even when the request failed).

### `data-table-kit` — Table, Row, Cell with scroll wrapper and hover row
- What: Table takes head: string[] and renders th scope=col uppercase 11px headers inside an overflow-x-auto bleed wrapper (-mx-5 px-5); Row adds row-hover tint and optional motion-flash; Cell p-2.5 pr-4. Used by every ERP list.
- Interface: <Table head={string[]}>{rows}</Table>; <Row flash>; <Cell className>
- External: tailwindcss
- To generalise: Add column defs, sort (aria-sort), pagination or virtualisation, sticky header, selection, caption, density toggle and mobile card fallback.
- Evidence: Used in 16 tables; there is no sort, pagination, caption or sticky header anywhere.

### `empty-state-kit-art` — Empty/Loading states with subject-specific line art
- What: EmptyArt: 96x72 inline SVG on tokens with six subjects (students, money, books, calendar, inbox, search); Empty (art + message + optional action, motion-fade); LoadingRows (shaped skeleton, role=status). Copy rule: an empty table says what belongs there and how to fill it.
- Interface: <EmptyArt kind className>; <Empty art action>message</Empty>; <LoadingRows rows>
- External: react
- To generalise: Make kind a registry (app registers its own drawings); separate loading from empty (ERP panels render <Empty>Loading...</Empty>).
- Evidence: Used in ERP modules and audit trail; counsellor/grading pages use dashed boxes instead.

### `initials-avatar-system` — Initials avatars with name-hashed hue, Person row and AvatarStack
- What: No photographs: initials on one of eight AA-checked bg/fg/ring pairs chosen by djb2 hash of the name (stable across consoles). initialsOf strips honorifics (Prof., Dr., Mr., Mrs., Ms., Shri, Smt.) and bracketed text; sizes xs 24, sm 32, md 40, lg 56px; Person (avatar + name + meta); AvatarStack with +N.
- Interface: <Avatar name size ring>; <Person name meta size>; <AvatarStack names max>; initialsOf(name)
- External: react
- To generalise: Palette from tokens; honorific list by locale; grapheme-aware initials (current \p{L} strip removes Indic vowel signs); optional image prop.
- Evidence: Imported in 6 files; product rule documented (no fake faces for minors).

### `stat-tile-sparkline-meter` — StatTile, Sparkline, Meter and dataviz constants
- What: StatTile (label, display-face value, optional CountUp, delta good/bad, hint, icon, 12-point sparkline with history in grey and current segment + 8px ring end marker); Meter (role=meter, aria-valuenow, 2px track); VIZ constants (series #2a78d6, status good/warning/serious/critical). Rules in header: single series, 2px lines, text never in series colour, table fallback.
- Interface: <StatTile label value delta deltaGood trend hint icon count suffix>; <Sparkline points>; <Meter value label>; VIZ
- External: lucide-react, motion.tsx CountUp
- To generalise: Pull series/status colours from tokens (3 different blues are hard-coded today); add aria-label to sparkline; drive from a chart palette module.
- Evidence: Used on admin and maestro dashboards; colour constants inconsistent (#2a78d6 vs token #1f6ac4).

### `heatmap-matrix-chart` — Single-hue magnitude heatmap with hatched no-data
- What: Table-based matrix (students x units): alpha ramp 0.14 + v*0.86 of --viz-series via color-mix, 2px surface gaps, hatched cell for not-assessed, weak (<40%) cells print their number, title tooltips, legend that wraps, rows fade in with capped delay, scope=row/col headers.
- Interface: <MasteryHeatmap units rows={{name, values:(number|null)[]}[]}>
- External: avatar.tsx
- To generalise: Rename to Heatmap(rowLabels, colLabels, values, format); make scroll container focusable (axe scrollable-region-focusable).
- Evidence: Rendered in my screenshot 04; accessibility by table semantics; no tests.

### `floating-glass-app-shell` — Floating glass top-nav shell with skip link, session slot and footer
- What: Root layout: sticky z-20 floating rounded-2xl glass nav (h-14 sm:h-16, logo tile + wordmark that hides under sm, scrollable link row, SessionBar slot), main max-w-6xl px-4 py-10, three-column footer (blurb, Consoles links, helpline block), Space Grotesk variable on html, viewport meta, title template and OpenGraph locale en_IN.
- Interface: RootLayout; const NAV, FOOTER_LINKS; metadata.title.template; viewport
- External: next ^15, next/font/google
- To generalise: Nav items from config; add aria-current for active link, mobile menu or bottom nav, accessible name for logo link on mobile.
- Evidence: At 390px the nav overflows (Passport clipped, no scroll affordance); logo link has no name under sm (axe link-name).

### `grouped-rail-console-shell` — Grouped sidebar rail that collapses to a horizontal chip strip
- What: Console template: breakout container w-[min(100%,88rem)], page header with eyebrow, rail of grouped modules (Office/People/Academics/Services) that is a sticky vertical list at lg and a snap-scrolling horizontal strip below, active item inset bar + aria-current, scrollIntoView of the active chip, module header with icon and blurb, overview tab = 4 headline tiles + dense one-line rows + two panels.
- Interface: GROUPS: {label, items:{id,label,icon,blurb}[]}[]; tab state; <nav aria-label>
- External: lucide-react
- To generalise: Drive from a module registry (id,label,icon,group,component); URL-sync the tab; replace admin-key state with the app's session.
- Evidence: Eleven modules shipped through it; responsive behaviour documented in comments.

### `detail-sheet-slide-over` — Right-side detail sheet with sticky header and sectioned record
- What: Slide-over (fixed inset-0, backdrop button, aside max-w-lg, shadow-2xl, motion-rise) showing one entity: sticky blurred header with large avatar and close, KPI trio, Section blocks (icon + uppercase title), list rows with Pills, PDF downloads fetched as blobs with a key header and opened in a new tab.
- Interface: <StudentRecord studentId adminKey call onClose>; internal <Section title icon>
- External: lucide-react
- To generalise: Generalise to <DetailSheet title subtitle avatar sections>; add focus trap, initial focus and focus return (aria-modal is set but nothing moves focus), scroll lock.
- Evidence: Esc handler present; comment claims the sheet takes focus but no focus() call exists in the repo.

### `key-login-card` — Centred key-entry (gate) card for operator consoles
- What: max-w-sm card with icon tile, title, one-line purpose, password input (min-h-11, font-mono), full-width submit with spinner, role=alert error; ERP variant has a RuledPaper banner. Distinguishes wrong key (401/403) from service trouble in the message; key kept in sessionStorage only.
- Interface: local state key/authedKey/error/busy; POST header x-admin-key
- External: lucide-react
- To generalise: Generalise to <GateCard title blurb onSubmit(secret)>; swap the header for the app's auth; keep the 401-vs-5xx message split.
- Evidence: Two copies exist (admin, erp) with slightly different markup.

### `session-bar-user-chip` — SessionBar: who is signed in + sign out with hard reload
- What: Shows avatar, name and role list from /api/auth/me and a Sign out button; re-checks on a custom window event (vep:auth-changed) and on tab visibilitychange; sign-out does a full page reload because consoles hold fetched data in memory on shared machines.
- Interface: default SessionBar; SESSION_EVENT; announceSignIn()
- External: lucide-react
- To generalise: Take me-endpoint and logout path as props; menu with profile/theme for richer apps.
- Evidence: Rationale for hard reload documented from a real shared-machine concern.

### `landing-marketing-sections` — Landing page section kit: hero, proof figures, product cards, principles, moments
- What: Server-rendered marketing page: pill badge, balanced gradient h1 (3.6rem), lede, primary + secondary CTA, code-drawn illustration, four Figure proof cards, 2x2 product cards with accent top bar/icon tile/eyebrow/bullets/arrow CTA, ladder chart card, three time-stamped 'moments' cards with gradient edge, dl principles grid, rule-soft divider. No pricing, FAQ or testimonial sections exist.
- Interface: const PRODUCTS, PRINCIPLES, LADDER, MOMENTS arrays rendered by Home(); SectionTitle; Figure; LinkButton
- External: lucide-react, next/link
- To generalise: Move content to a typed content file; add pricing/FAQ/testimonial/CTA-band/footer-links sections; add JSON-LD and OG image.
- Evidence: Rendered in screenshots 01-02; dt/dd structure fixed after axe findings (comment).

### `answer-routing-ladder-chart` — Horizontal ladder bar chart of routing tiers (L0-L5)
- What: Ordered list of five rungs with label gutter, track bar whose width encodes share, colour stepping from teal (cheap/instant) to red to maroon to slate (rare/premium), inside/outside labels, speed column.
- Interface: const LADDER: {layer,name,speed,share,width,fill,ink,inside}[]
- External: none
- To generalise: Generic <TierLadder tiers> with value 0-1; widths are hard-coded percentages not data.
- Evidence: Static marketing figure; widths are not computed from data.

### `chat-thread-ui` — Chat thread: bubbles, citations, feedback, typing dots, suggestions, composer
- What: Full-height chat (h-[calc(100vh-13rem)]): gradient user bubble with tail, bordered sunken assistant bubble, amber abstained variant with 'Queued for your teacher' note, citation chips (raw refs mapped to human labels), route chip, thumbs up/down with optimistic state, bouncing-dot typing indicator, aria-live list, auto-scroll, mode badge always visible (copilot/tutor/exam), language tabs for suggested prompts, 48px composer.
- Interface: Turn {role,text,meta?,feedback?}; MODE_LABEL; citationLabel(); ask(text); feedback(i,kind)
- External: lucide-react, MarkdownLite
- To generalise: Split into <ChatThread> / <Bubble> / <Composer> with streaming support (the PRD calls for SSE; the UI is request/response); replace animate-bounce with a reduced-motion-safe dots.
- Evidence: Rendered in screenshot 03; error copy never leaves a blank state (comment cites PRD section 8).

### `markdown-lite-renderer` — MarkdownLite safe renderer (no innerHTML)
- What: Renders bold, italic, code, blockquote, bullet and numbered lists, paragraphs, same-origin/https images with captions and YouTube-nocookie embeds as React elements only; unknown syntax stays text so model output cannot inject markup.
- Interface: <MarkdownLite text>
- External: react
- To generalise: Add tables, headings, links with rel=noopener, KaTeX hook; fix paragraph join (lines are joined with an empty string so soft-wrapped lines fuse words).
- Evidence: No unit tests in repo; paragraph.join('') defect read from code.

### `consent-switch-list` — Per-purpose consent switch list with guardian read-only mode
- What: List of purposes with ON/OFF pill buttons using role=switch + aria-checked; revoking asks window.confirm; guardian-managed variant shows read-only ON/OFF badges and explains why; copy says each purpose is separate and instantly revocable.
- Interface: PURPOSE_LABEL map; toggleConsent(consent); managedBy 'self'|'guardian'
- External: none
- To generalise: Extract <SwitchRow label checked onChange disabled reason>; replace window.confirm with the confirm dialog primitive; labels from i18n.
- Evidence: Two copies (student, parent) with different sizes; behaviour tested at API level only.

### `audit-trail-viewer` — Audit trail viewer with filters and humanised actions
- What: Filter by person, area and from-date; entries rendered as 'Actor verb' with area label, entity + short id, reason code and en-IN timestamp; skeleton, error (role=alert, reassuring copy) and empty states; 'tamper-evident' pill; action strings like erp.fee_payment turned into English via an area map.
- Interface: <AuditTrail adminKey>; GET /api/admin/audit?limit&actorId&action&from; /api/admin/audit/facets
- External: lucide-react, avatar.tsx, art.tsx, motion.tsx
- To generalise: Take fetcher and area map as props; add cursor pagination (limit fixed at 60), date range, export.
- Evidence: Backed by DB-level append-only log (platform lens).

### `ops-dashboard-kill-switches` — Operations dashboard: unit-economics tiles, cost table, kill-switch toggles
- What: Two StatTile rows, cost-by-route mono table with Meter against a limit, kill-switch list of role=switch toggles (ON teal, OFF red-700), academic tiles, embedded AuditTrail; 'cost appears only here' rule.
- Interface: Dashboard interface {ops, academic}; toggleSwitch(key, enabled)
- External: viz.tsx, audit-trail.tsx
- To generalise: Pattern is reusable (tiles + table + flags) but data shape is AI-cost specific.
- Evidence: Rendered with mock data only by me; no tests.

### `verify-credential-page` — Public credential verification page with sample card
- What: Split hero with a sample passport card, verify form (min-h-12), sample-credential shortcut, result panel (emerald 'Authentic' banner, holder/issuer/issued dl, endorsed skills with level pill and artifact count, 'what this proves / does not contain' note) and failure message mapping reason codes to plain language.
- Interface: verifyId(id) -> GET /verify/:id => {valid, reason, issuedAt, vc}
- External: lucide-react
- To generalise: Generalise as a <VerificationResult> for receipts, certificates, licences.
- Evidence: Signed credential flow covered by API tests (platform lens).

### `human-in-loop-review-card` — AI pre-grade review card with override and draft-publish stages
- What: Review list where each card shows context, quoted submission, proposed score + rationale box, a Confirm button that relabels to 'Release as N/M' when an override is typed, override number + 'why? (becomes an exemplar)' input; assessments page is a form -> draft -> published -> submitted stage machine with status chips; library has answer textarea + verify button.
- Interface: QueueItem; override state {score, rationale}; Stage 'form'|'draft'|'published'|'submitted'
- External: useDemoRole
- To generalise: Generic <ReviewCard proposal evidence onConfirm onOverride>; reusable for any human-confirms-AI workflow.
- Evidence: Copy rule: nothing reaches a student until faculty confirm.

### `stepper-live-flow` — Three-step live flow cards with polling status
- What: Three bordered step cards (open period -> students scan -> confirm and close) that turn emerald when reached, inline buttons, QR nonce preview, and a 4-second poll showing 'syncing...' spinner then 'ERP synced'.
- Interface: Step 'idle'|'opened'|'scanned'|'closed'; poll interval 4000ms
- External: lucide-react
- To generalise: Generic <StepCards steps current>; the date fix (Intl en-CA local date) is the reusable lesson.
- Evidence: Demo-only simulate endpoint.

### `timetable-grid` — Weekly timetable grid with add-slot form
- What: Period x day table (Mon-Sat, 6 periods) with filled cells as sunken rounded tiles (subject + room) and dashed empty cells, th scope=row period labels, form with clash error shown as role=alert.
- Interface: TimetablePanel({call, sectionId}); DAYS; byKey Map
- External: none
- To generalise: Extract <WeekGrid slots days periods onCellClick>; add drag and edit; start-of-week by locale.
- Evidence: Server-side clash check (platform lens).

### `crud-panel-pattern` — ERP panel pattern: form + table + empty + busy across 11 modules
- What: 1,862-line panels.tsx with eight panel components (Admissions, Fees, Exams, Timetable, Staff and payroll, Library, Campus = hostel and transport, Office = inventory/visitors/certificates/notices) plus three inline tabs in erp/page.tsx (Overview, Students, Attendance register) all built from Panel + Field + Table + Pill + useForm + useErpCall; flash banners (emerald) on success; CSV download via blob; row actions as ghost Buttons.
- Interface: useErpCall(adminKey) => call<T>(path, init) => T|null; <XPanel call students academics onChanged>
- External: erp-kit, lucide-react
- To generalise: Replace with a schema-driven CRUD generator (resource def -> form fields + table columns + row actions); real error handling instead of null returns.
- Evidence: Eleven console tabs in the deployed demo; heavy copy-paste across panels (36 <Empty> usages, 16 <Table> usages).

### `locale-format-helpers` — Indian locale formatting helpers (INR, en-IN dates, local ISO date)
- What: inr(n) = ₹ + Math.round(n).toLocaleString('en-IN') (lakh grouping); timestamps via toLocaleString('en-IN', {day:'2-digit', month:'short', hour, minute}); local ISO date via Intl.DateTimeFormat('en-CA'); PDF variant prints 'Rs.' because Helvetica has no rupee glyph.
- Interface: inr(value); toLocaleString('en-IN', opts); new Intl.DateTimeFormat('en-CA').format(d)
- External: Intl
- To generalise: One formatters module taking locale + currency + timezone from config; the payroll month still uses toISOString (UTC).
- Evidence: Timezone rationale documented (INSTITUTION_TIMEZONE); one UTC slip remains in StaffPanel.

### `pdf-letterhead-documents` — PDF letterhead sheet: receipts, certificates, QR passport
- What: pdf-lib A4 template: institution name 20pt bold, subtitle grey, hairline rule, label/value rows (label x=50 grey, value x=240), strong rows 12pt bold, footer rule + small note + signatory line, width-measured paragraph wrapping for certificate text, QR (qrcode) embedded for the passport.
- Interface: feeReceiptPdf(ctx, paymentId); certificatePdf(ctx, certificateId); exportPassportPdf(ctx, {credentialId, verifyBaseUrl})
- External: pdf-lib ^1.17, qrcode ^1.5, env INSTITUTION_NAME
- To generalise: Take brand colours, logo, fonts (embed a Unicode font for the rupee sign and Kannada) and layout rows as data.
- Evidence: Tests in apps/api/test/erp-record.test.ts and features.test.ts.

### `csv-export-formula-safe` — CSV export with spreadsheet-formula neutralising
- What: toCsv quotes cells and prefixes a quote to values starting with = + - @ tab CR so imported names cannot execute in the office spreadsheet; client downloads via authenticated fetch -> blob -> anchor click.
- Interface: toCsv(headers, rows); downloadCsv(dataset) in the console
- External: none
- To generalise: None; add BOM option for Excel and locale delimiter.
- Evidence: erp-record.test.ts asserts quoting and formula defusing.

### `axe-wcag-gate` — Playwright + axe-core WCAG 2.2 AA gate script
- What: Loads each route in headless Chromium (1280x900), injects axe-core, runs tags wcag2a/aa, 21a/aa, 22aa, fails the build on any violation, skips cleanly when no browser or server is present.
- Interface: node scripts/check-a11y.mjs [baseUrl]; env A11Y_BASE_URL, A11Y_CHROME
- External: axe-core ^4.10 (lock 4.13.0), playwright-core ^1.49 (lock 1.62.1)
- To generalise: Route list from the app manifest; add mobile viewport; wire into CI (ci.yml only runs the bundle budget); fix the hard-coded browser path.
- Evidence: Script documents a prior 335-node failure; but it is not in CI and the 1280px-only run misses the mobile violations I found.

### `bundle-budget-gate` — First-load JS gzip budget gate
- What: Reads .next/app-build-manifest.json, gzips each page's JS and fails above 250 KB (worst page reported); designed for 10-20k INR Android on 4G; wired into the web-vitals CI job.
- Interface: node scripts/check-bundle-budget.mjs; BUDGET_KB=250
- External: node:zlib
- To generalise: Budget per route class; Next 15 manifest path may change; add LCP via Lighthouse CI (referenced but not wired).
- Evidence: Runs in CI after next build.

### `next-runtime-api-proxy` — Next catch-all runtime proxy to the API with cookie passthrough
- What: Route handler forwards content-type, accept, authorization, cookie, x-sso-subject, x-admin-key to API_URL read per request, passes set-cookie back, returns a JSON 502 with a plain-language detail when the API is down, force-dynamic.
- Interface: GET|POST|PATCH|PUT|DELETE proxy; env API_URL
- External: env API_URL, next/server
- To generalise: Header allow-list from config; stream request bodies; drop dev-only x-sso-subject forwarding in production.
- Evidence: Comment documents why build-time rewrites were abandoned.

### `microcopy-honesty-patterns` — Honest, never-blank microcopy patterns
- What: Reusable message rules: say what happened and what still works ('your question wasn't lost'), say what is not wrong ('your key is fine'), blocked actions offer a next step (tutor fallback asks the student to try step one), stubs explain state (SSO popover), empty states say how to fill them, AI involvement always labelled, safety information (helplines) always on screen.
- Interface: constants ABSTENTION_PREFIX/OFFER, RATE_LIMIT_MESSAGE, DEGRADED_MESSAGE, KILLED_MESSAGE, TUTOR_FALLBACK, GENERIC_FALLBACK; web inline strings
- External: none
- To generalise: Move into a catalogue keyed by message id with locale variants and a lint that every error path has a message.
- Evidence: Guardrail tests assert fallbacks; PRD rule 'never a blank screen'.

### `bilingual-message-tables` — EN/KN message tables with fallback-to-English lookup
- What: Server messages are dict[lang] tables with _msg(table, language) falling back to en; web has SUGGESTED Record<'en'|'kn', string[]> and a language tab switch. Everything else in the UI is English only; there is no i18n library, no locale routing and no lang attribute on Kannada text.
- Interface: _msg(table, language); SUGGESTED[lang]; preferred_language (server)
- External: none
- To generalise: Adopt a catalogue (ICU messages) with locale negotiation, per-node lang attributes and an Indic webfont.
- Evidence: KN tests in pilot.test.ts and golden evals (platform lens).

### `mobile-rn-chat-scaffold` — Expo React Native tutor chat scaffold
- What: Single-screen chat (89 lines): SafeAreaView, ScrollView log, 44px TextInput + Ask Pressable, StyleSheet using Tailwind stone greys (#fafaf9, #1c1917, #d6d3d1) with no brand colour; offline copy stub; kept outside the pnpm workspace.
- Interface: App(); EXPO_PUBLIC_API_URL
- External: expo ~53.0, react-native 0.79.2, react 19.0.0, expo-status-bar ~2.2.0
- To generalise: Shared tokens package (JSON) consumed by Tailwind and React Native StyleSheet; navigation, offline cache, accessibility roles.
- Evidence: README says offline cache layer is future work; no tests.

### `explainer-svg-diagrams` — Hand-written explainer SVG diagrams for tutor answers
- What: Three 640-wide inline-style SVGs (formula flow, two-line chart, bucket diagram) attached to verified answers through markdown image syntax; still in the old indigo palette (#4f46e5 / #eef2ff) with stone greys and dataviz blue/green (#2a78d6, #008300).
- Interface: ![alt](/diagrams/x.svg) inside answer markdown
- External: none
- To generalise: Generate diagrams from tokens so they follow the brand; accessibility titles/desc are missing.
- Evidence: Referenced by seeded library answers (platform lens).

### `campus-scene-illustration` — Token-driven inline SVG illustration (campus scene, ruled paper)
- What: CampusScene (720x260 hall with dome, wings, students, soft glow, no hard edge) and RuledPaper pattern drawn in SVG with CSS variables, so they inherit the palette, cost no request and scale. Principle: illustrate the actual place, not abstract blobs.
- Interface: <CampusScene className>; <RuledPaper className>
- External: none
- To generalise: Keep the technique (SVG + var(--token)); replace the subject per app.
- Evidence: Rendered in screenshot 01; comments record colour fixes (light red reads pink).

### `card-grid-dashboard-template` — PageHeader + staggered card-grid dashboard template
- What: Self-service/summary page recipe: space-y-8 stack, PageHeader, 'stagger grid gap-5 lg:grid-cols-2' of Cards each with its own loading text, empty text and content, inset rounded-xl sunken stat blocks (display-face tabular numbers), closing explanatory strip.
- Interface: useDemoStudent()/useDemoRole(role) => {session, unavailable, call}; Card grid
- External: ui.tsx, viz.tsx, use-demo-role.ts
- To generalise: Wrap as <DashboardPage header cards[]> with suspense-style loading per card.
- Evidence: Rendered in screenshot 06.

## Coverage

Surveyed: all of apps/web (32 files: globals.css, layout.tsx, 11 route pages, 12 components, API proxy and verify route handlers, icon.svg, 3 diagrams, a11y and bundle scripts, package/next/postcss config); apps/mobile (App.tsx, app.json, README); docs/ (README.md, prd-traceability.md, deploy-railway.md; dpia.md grepped for UX-relevant lines); .github/workflows/ci.yml; user-facing strings and templates in apps/ai-gateway/gateway (cascade.py, guardrails.py, wellness.py, registry.json), apps/api notifications/escalation templates, and visual output code in apps/api/src/modules/erp/documents.ts and compass/pdf.ts. The repo has no CLAUDE.md, AGENTS.md, gemini.md, DESIGN.md, PRODUCT.md or architecture/ directory (verified via git ls-files). Rendered: copied apps/web to a scratch dir (repo untouched), installed deps, ran next dev against a throwaway mock API with fictitious data, captured 6 screenshots (shots/01-06, JPEG, 30-107 KB each) and ran axe-core WCAG 2.2 AA on 9 routes at 1280px and 390px; servers stopped afterwards. Six other files in shots/ (admin-login.png, erp-login.png, landing-desktop.jpg, landing-mobile.jpg, passport.png, pilot-empty.png) pre-date this run and were not made by this lens. Skipped as outside the experience lens, with reason: apps/api/src (identity, consent, maestro, erp service, compass, pilot, outbox, scheduler: server logic, covered by the platform lens) and apps/api/test (32 test files); packages/db (schema and 9 migrations) and packages/events (no visual layer); apps/ai-gateway providers/deid/semcache/tracing/voice/evals/tests (no UI); scripts/ (model-boundary, secrets, load-test: ops gates); Dockerfiles and railway.json (deploy); apps/ai-gateway/vep_ai_gateway.egg-info and pnpm-lock.yaml (generated; the lockfile was used only to read pinned versions). No secrets observed in the web layer; .env.example holds variable names only.

Top-level inventory check (`git ls-files | cut -d/ -f1-3 | sort | uniq -c | sort -rn`), mapped to this report:

| path prefix (files) | status |
|---|---|
| `apps/api/src` (37), `apps/api/test` (32), `apps/api/scripts` | skipped (server logic and tests; platform lens). Visual output code read: `modules/erp/documents.ts`, `modules/compass/pdf.ts`, `modules/notifications/service.ts`, `modules/wellness/escalation.ts` |
| `apps/web/src` (32) | fully covered (all files read) |
| `packages/db/src` (15), `packages/db/migrations` (14) | skipped (no visual layer) |
| `apps/ai-gateway/gateway` (13), `tests` (7), `evals` (4), `prompts` (1) | only user-facing message tables read (`cascade.py`, `guardrails.py`, `wellness.py`, `registry.json`); rest skipped |
| `packages/events/src` (4) | skipped |
| `apps/web/public` (3 SVG diagrams), `apps/web/scripts` (2 gates) | covered |
| `apps/web` config (`package.json`, `next.config.ts`, `postcss.config.mjs`, `tsconfig.json`, `Dockerfile`, `railway.json`) | package/next/postcss read; Dockerfile read for fonts/runtime; railway.json skipped |
| `apps/mobile` (4) | covered |
| `docs/` (4), `README.md`, `.env.example`, `.github/workflows/ci.yml` | covered (dpia grepped, restore-drill skipped as ops) |
| `scripts/` (3), root configs, `pnpm-lock.yaml`, `apps/ai-gateway/vep_ai_gateway.egg-info` | skipped (ops gates/generated); lockfile read only for pinned versions |
