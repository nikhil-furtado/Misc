# web-design: experience lens survey (visual and interaction layer)

Repo: `/home/user/web-design` (read-only survey, shallow clone, 839 tracked files). It is an agency workspace of mostly static client sites and WordPress, Shopify and Astro themes, plus a large body of knowledge docs (`KNOWLEDGE_BASE.md` 851 lines, `gemini.md` 4103 lines, `findings.md`, `progress.md`, `task_plan.md`, `architecture/*.md`). There is no shared component library and no shared token file: every site re-declares its own tokens. The reusable value is (1) the documented design language and hard rules, (2) about ten distinct, internally consistent token families, and (3) a set of proven interaction components that are copy-paste today and should become parameterised modules.

Screenshots (1280x800, Playwright, zero horizontal overflow on all six) are in `/home/user/Misc/foundry/docs/portfolio/web-design/shots/`: `investoday-lp-desktop.jpg`, `prettyu-home-desktop.jpg`, `mysore-yoga-home-desktop.jpg`, `hor-saree-home-desktop.jpg`, `nitksaa-convention-desktop.jpg`, `linear-ops-dashboard-desktop.jpg`.

## Design language

The repo documents its own language as the "Anti-AI-Aesthetic" (`KNOWLEDGE_BASE.md` sections 1 and 9, `gemini.md` lines 1-30, `architecture/tech_stack_and_design_standards.md`). Stated principles, all of which are checkable:

- Warm tinted neutrals only (alabaster, sand, khadi, paper). No raw `#fff` page backgrounds, no raw gray. One sharp accent per site (gold, terracotta, lime, brass, indigo).
- Serif display plus geometric or humanist sans. `KNOWLEDGE_BASE.md` bans Fraunces and Instrument Serif as defaults and bans the "Lila" purple-gradient-on-white look. (brev-theme still ships Fraunces; see Inconsistencies.)
- Single-anchor rule per viewport, asymmetry, generous negative space, section spacing 80-120px.
- Proximity rule on an 8px grid: 12px between related elements, 24px between unrelated.
- Layered two-shadow elevation (ambient plus key). Border and shadow are mutually exclusive on one element.
- Uppercase text is always letter-spaced (0.08em to 0.15em; HOR goes to 0.22em and 0.32em).
- Measure 45-75ch. Headings use `clamp()`. Full-height heroes use `min-h-[100dvh]`, never `h-screen`.
- Hover effects isolated behind `@media (hover:hover) and (pointer:fine)`. Touch targets 44-48px with `touch-action: manipulation`.
- Eyebrow labels at most one per three sections. No `<div>` mockups for product previews. No decorative quotation marks. Numerals in metrics are modern sans lining figures, not old-style serif figures.
- First-fold budget (Prettyu `findings.md`): 88px chrome plus 40px padding leaves 422px, bento tiles `h-[165px] xl:h-[195px]`.
- Performance and SEO standards that shape the visuals: LCP <= 2.5s, INP <= 200ms, CLS < 0.1, preload hero with `fetchpriority=high`, width and height on every image (`architecture/core_web_vitals_mobile_spec.md`).

Hard behavioural rules (`gemini.md` Project Constitution): Zero Emojis (inline SVG only), Sacred Copy Mandate (never rewrite client copy, numbers or contacts), Dual Directory Sync (root `x.html` mirrors `projects|websites/x/index.html` 1:1), Global Scope Mutation (repo-wide regex for any global change), no em-dash or en-dash in user-facing copy, git on demand only, image generation via a CLI mandate. Tunable "dials" in the KB: `DESIGN_VARIANCE=8`, `MOTION_INTENSITY=6`, `VISUAL_DENSITY=4`.

Observed reality in code is looser than the doctrine: the doctrine is the asset, the code is evidence that it works when applied (Prettyu, Mysore, HOR are the most faithful).

## Tokens

All values below were read from source. "Source" gives the file. No shared token file exists; each block is an independent family.

### Palettes

**T1. Mysore khadi daylight** (`websites/mysore-yoga/styles.css`, identical copy in `projects/mysore-yoga/styles.css`)

| Token | Value | Role |
|---|---|---|
| `--color-terracotta` | `#b04e2a` | primary accent (rich `#943b1a`, dark `#6e290f`, light `#faeee8`, tint `rgba(176,78,42,.08)`) |
| sandalwood | `#d4b895`, `#f3eadc`, `#f5ecde`, `#a6845b` | warm secondary surfaces |
| turmeric | `#d4820a` (glow `#fbbf24`, light `#fef4dc`) | highlight |
| marigold | `#e8991c` | highlight |
| forest | `#1b352a` (dark `#0f2019`, sage `#3b5e4e`, light `#e8f1ec`) | secondary brand, dark panels |
| parchment / khadi | `#fbf7ef` (warm `#f3ebdc`, deep `#e8dcc8`, card `#fffdf9`) | page and card backgrounds |
| border | `#dfd2be`, strong `#c5b093` | hairlines |
| granite (text) | `#1e1a17`, `#524840`, `#786d62` | ink, body, muted |

**T2. Prettyu luxury light** (`websites/prettyumakeovers/assets/css/style.css` lines 9-45, Tailwind CDN config in each page head, `wordpress-theme/style.css`)

| Token | Value |
|---|---|
| `--bg-primary` / `--bg-secondary` / `--bg-tertiary` | `#FAF8F5` / `#F4EFEA` / `#EBE3DA` |
| `--surface-card` / `--surface-subtle` / `--surface-dark` | `#FFFFFF` / `#F9F5F1` / `#1A1615` |
| `--accent-gold` / `-hover` / `-light` | `#C5A880` / `#B29367` / `#F2E8DC` |
| `--accent-rose` / `-subtle` (asset CSS only) | `#D98880` / `#FAECEB` |
| text noir / primary / body / muted / light | `#181514` / `#2C2623` / `#4E4742` / `#7E756F` / `#FAF8F5` |
| `--border-silk` / `-dark` | `#EAE2D8` / `#D4C7BA` |
| Tailwind extend | `alabaster #FAF8F5`, `sand #F4EFEA`, `noir #181514`, `gold #C5A880`, `gold-hover #B29367`, `border-silk #EAE2D8` |
| WhatsApp | `#25D366` (documented minimum icon size 20px, white handset) |

Docs variant in `findings.md` and `gemini.md` 3353-3398 lists sand `#F3ECE4`, bronze `#B08B59`, espresso `#1C1817`, stone `#6B635E`, silk `#E8DFD5`; the code uses the table above (drift).

**T3. HOR quiet luxury (Shopify)** (`websites/HOR/assets/theme.css`)

| Token | Value |
|---|---|
| `--color-black` / `--color-dark-surface` | `#101010` / `#181816` |
| `--color-paper` / `-paper-light` / `--color-stone` | `#fbf9f6` / `#fff` / `#f2eee8` |
| `--color-border` / `-border-subtle` / `-border-dark` | `#e8e3db` / `rgba(16,16,16,.08)` / `rgba(255,255,255,.12)` |
| `--color-muted` / `--color-brass` | `#6e6b66` / `#9b7e4d` |

Contradicting palette in `websites/HOR/config/settings_schema.json` and README: Imperial Emerald `#0e2319`, Antique Gold `#c5a059`, Wine `#4a0e17`, main bg `#faf8f5`, secondary `#f3efea`, charcoal `#1a1816`. `theme.css` consumes none of these settings.

**T4. Linear Ops dark admin** (`dashboard.html`)

| Token | Value |
|---|---|
| `--canvas` | `#010102` |
| `--surface-1` / `-2` / `-3` / `-4` | `#0f1011` / `#141516` / `#18191a` / `#191a1b` |
| `--hairline` / `-strong` / `-tertiary` | `#23252a` / `#34343a` / `#3e3e44` |
| `--primary` / `--primary-hover` | `#5e6ad2` / `#828fff` |
| ink | `#f7f8f8`, `#d0d6e0`, `#8a8f98`, `#62666d` |
| `--success` / `--error` / `--warning` | `#27a644` / `#ff3b30` / `#ff9f0a` |

**T5. Investoday workshop light (blue)** (inline `<style>` of `index.html`, identical in `websites/aiui-forex-landing/index.html`)

| Token | Value |
|---|---|
| `--ink` / `--muted` / `--line` / `--soft` | `#0f172a` / `#64748b` / `#e2e8f0` / `#f8fafc` |
| `--accent` / `-hover` / `--accent2` / `--accent-cyan` | `#1457d9` / `#0d47b8` / `#0b3fa3` / `#00f2fe` |
| `--success` / `--gold` | `#10b981` / `#f59e0b` |
| final CTA gradient | `#0d1b36` to `#15294a`; price accent `#38ef7d` |

**T6. AIUI cyber glass (orphaned legacy)** (`styles.css` 2188 lines, copy in `websites/aiui-forex-landing/styles.css`; not linked by the current `index.html`)

`--bg-dark #07090e`, `--bg-card rgba(15,23,42,.95)`, `--border-glass rgba(255,255,255,.15)`, `--cyan-primary #00f2fe`, `--cyan-secondary #4facfe`, text `#fff / #cbd5e1 / #94a3b8`.

**T7. NITKSAA convention navy and teal** (inline in `global-alumni-convention-2026.html`)

`--navy #00374e`, `--navy-dark #002333`, `--teal #028398`, `--teal-dark #015c6b`, `--charcoal #1e1e1e`, `--charcoal-soft #5a5a5a`, `--accent #d4a017`, `--accent-light / --amber / --sandy #ffc402`, `--light-gray #f8f9fa`, `--gray-bg #f1f4f8`, `--line rgba(30,30,30,.12)`.

**T8. Brev dark aubergine and gold** (`websites/brev-theme/tailwind.config.js`, `src/input.css`)

| Token | Value |
|---|---|
| `brevbg` / `surface` | `#05020a` / `#0c0514` |
| `gold` light / DEFAULT / dark | `#f7b844` / `#f5a623` / `#cf8610` |
| `aubergine` 50 to 950 | `#f8f4fb` ... `#1b0d2d` |
| CSS vars | `--brev-bg-solid #05020a`, `--brev-bg-surface #0c0514`, `--brev-bg-card rgba(12,5,20,.6)`, text `#fcfaf6 / #d1cbdc / #8e84a1`, `--brev-accent-gold #f5a623`, `--brev-accent-gold-glow rgba(245,166,35,.15)`, `--brev-hairline rgba(255,255,255,.08)` |

**T9. Restaurant dark and gold** (`websites/restaurant-theme/tailwind.config.js`)

`darkbg #0d0e12`, `surface #161822`, `gold` light/DEFAULT/dark `#e6c8a3` / `#cfa278` / `#a87e53`, `tintedSlate` 50 to 950 `#f6f7fa` ... `#13161f`.

**T10. Demo-site (Astro) dark and lime** (`websites/demo-site/src/styles/global.css`)

`--bg-canvas #0d0d0d`, `--bg-surface-1/2/3 #181818 / #242424 / #2d2d2d`, `--ink-pri #f3f4f6`, `--ink-muted #d1d5db`, `--ink-subtle #9ca3af`, `--accent #D2FF00`, `--accent-hover #e6ff66`, `--spotlight-glow rgba(210,255,0,.08)`, `--hairline rgba(255,255,255,.08)`, `--hairline-strong rgba(255,255,255,.15)`. The same dark scale is documented in `architecture/award_winning_site_analysis.md` (`--bg-base #0D0D0D`, `--text-sec #9CA3AF`, `--border #2D2D2D`).

**Documented only (source not in repo)**, from `gemini.md`: Heal Fit Zone (Obsidian `#0B0C0E`, Terracotta `#E05338`, Amberite `#D49B45`, Sage `#6B9080`, Chalk `#F5F2EB`, lines 3186-3207), Mysore Yoga khadi (`#fbf7ef`, `#b04e2a`, `#1b352a`, `#2b2621`, lines 2246-2275), MIT xPRO `#a31f34`, RxPro `#F63F52`, Ayur Drink (forest `#0F281E`, amber `#C89B3C`, saffron `#C25E2E`, linen `#FAF7F2`), Bankiva (`#0a0d12`, `#f59e0b`, `#10b981`), TBD Studio (`#050505`, Geist), Quadro (`#002545`, coral `#ff595c`, Figtree), Planet Mysuru "Brisk" (hard offset shadows `2px solid #101114`).

### Typography

| Family | Display / heading | Body | Other | Source |
|---|---|---|---|---|
| T1 Mysore | `--font-display` Marcellus; `--font-heading` Rozha One; `--font-editorial` Cormorant Garamond; `--font-crest` Cinzel Decorative | `--font-body` Outfit | none | `websites/mysore-yoga/styles.css` 155-159 |
| T2 Prettyu | `--font-serif` Cormorant Garamond | `--font-sans` Plus Jakarta Sans | `--font-mono` DM Mono | `assets/css/style.css` 36-38 |
| T3 HOR | Cormorant Garamond, Playfair Display | Jost (weight 300, line-height 1.75) | tracking `.22em` and `.32em` | `websites/HOR/assets/theme.css` |
| T4 Linear Ops | Outfit | Inter | JetBrains Mono | `dashboard.html` |
| T5 Investoday | Outfit | Inter | Noto Sans Kannada; h1 `clamp(40px,5vw,62px)`, letter-spacing -1.8px | `index.html` |
| T7 NITKSAA | Poppins | Nunito | none | `global-alumni-convention-2026.html` |
| T8 Brev | Fraunces | Space Grotesk | Space Grotesk mono | `tailwind.config.js` |
| T9 Restaurant | Lora | Outfit | none | `tailwind.config.js` |
| T10 Demo | Playfair Display | Outfit | none | `global.css` |

Type scale facts: Mysore `.section-title` is `clamp(2.15rem, 3.6vw, 3.25rem)`, body line-height 1.68. Prettyu hero H1 is `text-3xl sm:text-4xl lg:text-[42px] xl:text-[48px]` with an italic gold span. Prettyu documents a 3-tier scale in `findings.md` (`text-4xl sm:text-5xl lg:text-6xl`) that differs from the code.

### Radii, shadows, motion, layout widths

| Family | Radii | Shadows | Motion | Container |
|---|---|---|---|---|
| T1 Mysore | `--radius-sm/md/lg/xl` 10/16/24/32px; `--radius-arch: 240px 240px 24px 24px`; pill 9999px | `--shadow-ambient: 0 12px 32px -8px rgba(30,26,23,.08), 0 4px 12px -2px rgba(176,78,42,.05)`; `--shadow-elevated: 0 24px 54px -12px rgba(30,26,23,.18), 0 8px 20px -4px rgba(176,78,42,.1)`; `--shadow-terracotta: 0 12px 28px -6px rgba(176,78,42,.38)`; `--shadow-forest: 0 14px 32px -6px rgba(27,53,42,.35)` | `--ease-out-expo: cubic-bezier(0.16,1,0.3,1)` | `--container-max: 1320px` |
| T2 Prettyu | 4 / 8 / 16 / 9999px | `--shadow-sm: 0 2px 8px rgba(24,21,20,.04)`; `-md: 0 8px 24px rgba(24,21,20,.06)`; `-lg: 0 16px 40px rgba(24,21,20,.08)`; `--shadow-glow: 0 0 25px rgba(197,168,128,.25)` | `--transition: all 0.3s cubic-bezier(0.16,1,0.3,1)` | Tailwind defaults |
| T3 HOR | not tokenised | none tokenised | `--ease-editorial: cubic-bezier(0.22,1,0.36,1)`, `--transition-slow .6s`, `--transition-fast .3s ease` | `.site-wrap` max 1680px, padding 20 / 36 / 48px at base / 768 / 1024 |
| T4 Linear Ops | 6 / 8 / 12 / 16px | none | `--transition: 0.2s cubic-bezier(0.16,1,0.3,1)` | 260px sticky sidebar plus fluid main |
| T5 Investoday | 16 / 24px | `--shadow-sm: 0 4px 12px rgba(15,23,42,.05)`; `-md: 0 14px 36px rgba(15,23,42,.08)`; `-lg: 0 24px 54px rgba(20,87,217,.16)` | n/a | n/a |
| T6 AIUI cyber | 24 / 16 / 10 / 9999px | glow and card shadows | n/a | `--container-max: 1240px` |
| T7 NITKSAA | n/a | n/a | Lenis plus GSAP | wrap 1180px, 32px padding |
| T8 Brev | `card 1.25rem`, `input .75rem`, pill | spotlight glow | marquee 25s, tilt, magnetic | Tailwind spacing extras 18 / 22 / 30 |
| T9 Restaurant | `card 1.25rem`, `input .75rem` | glass and border-glow utilities | ScrollSmoother `smooth: 1.5` | n/a |
| T10 Demo | `.btn-premium` radius 30px | n/a | Lenis plus GSAP ticker | grid `repeat(auto-fit, minmax(280px, 1fr))` |

### Breakpoints seen

Max-width: 480, 640, 768, 800 (Investoday mobile bar), 900, 960, 1024, 1080, 1200, 1280 (Mysore tightening band 1201-1360px), 1360. HOR is the only mobile-first (min-width) system: 480 / 640 / 768 / 1024 / 1100 / 1280. Documented nav tiers (Heal Fit Zone): under 640, 640-1023, 1024-1279, 1280 and up. Documented Framer-replica tiers: mobile under 810, tablet 810-1199, desktop 1200 and up. Prettyu applies a smaller `.nav-link` size at 1024-1279.

### Grid and spacing

Documented 4/8px grid with section spacing 80-120px and the 12px / 24px proximity pair. Code mostly uses ad hoc px or Tailwind scale, no spacing tokens (except brev Tailwind extras 18/22/30 and `--container-max`).

## Theming mechanism

There is no cross-project theming mechanism. Findings:

- **Per-project CSS custom properties on `:root`** (Mysore, Prettyu, HOR, Investoday, dashboard, demo-site). Naming differs per project (`--color-*`, `--bg-*`, `--brev-*`, bare `--ink`, `--line`).
- **Tailwind `theme.extend.colors`** in WordPress themes (`websites/brev-theme/tailwind.config.js`, `websites/restaurant-theme/tailwind.config.js`) compiled by `tailwindcss ^3.4.1` from `src/input.css` to `style.css`; Prettyu static pages use the Tailwind CDN with an inline config block.
- **Shopify** `config/settings_schema.json` exposes colour pickers (`color_primary`, `color_accent_gold`, `color_wine`, `color_bg_main`, `color_bg_secondary`, `color_text_main`) but `assets/theme.css` is a static file and does not read them; only `layout/theme.liquid` uses `settings.color_primary` for the `theme-color` meta. The merchant-facing theming promise is therefore not wired.
- **No dark mode**: zero hits for `prefers-color-scheme`, `data-theme`, `next-themes` or a toggle. Light sites are light-only (Mysore deliberately bans night mode and purges legacy `yoganagari_sandhya_theme` localStorage keys); dark sites are dark-only.
- **No `prefers-reduced-motion`** in any first-party code (only 3 hits, all inside the scraped third-party `.tmp/scraped_lp.html`).
- Brand swap today means editing a `:root` block by hand, replacing Tailwind config, or editing inline styles. HOR and Mysore also hard-code colours in components and inline styles, so a token swap alone is not enough.

Implication for Foundry: a single three-layer token contract (primitive, semantic, component) emitted as CSS variables plus a Tailwind preset, with a `data-theme` attribute and `prefers-color-scheme`/`prefers-reduced-motion` handling, does not exist here and has to be created. The ten palettes above are ready-made presets.

## Component inventory

Locations are first-party implementations. "Variants" lists what was seen. A11y notes are from code, not from an audit tool.

| Component | Where (path) | Variants seen | Notes |
|---|---|---|---|
| Button | `websites/prettyumakeovers/assets/css/style.css` (`.btn-primary/.btn-secondary/.btn-gold`); `websites/mysore-yoga/styles.css` (`.btn`, `.btn-icon-circle`); `index.html`; `websites/brev-theme/src/input.css` (`.brev-btn-primary/-secondary`); `websites/HOR/assets/theme.css` (`.btn-minimal*`) | pill, gold, ghost, glossy `.xbtn`, magnetic, underline link (`.link-line`) | min-height 52px (Investoday `.btn`), uppercase tracked |
| Badge / pill / chip | Prettyu `.badge-luxury`, `.filter-pill`; Mysore `.eyebrow`, `.filter-btn`; dashboard badges | status, filter, eyebrow | filter pills drive portfolio JS |
| Glass panel / card | root `styles.css` `.glass-panel`; restaurant `.glassmorphism`, `.glassmorphism-light`, `.border-glow`; brev `.spotlight-card`; Mysore `.double-bezel`, `.arch-image-frame` | glass, spotlight (mouse CSS vars), double bezel, arch | `--mouse-x/--mouse-y` radial glow with masked 1.5px border |
| Image card with overlay | Prettyu `.image-card-container`, `.image-overlay-gradient` | gradient overlay | forced white text via `!important` |
| Header / nav | Prettyu `.site-header` (sticky blur, `.scrolled` shadow), `.nav-link` gold underline; Mysore `.header-main` plus `.nav-desktop` pill nav and notice bar; brev `header.php` floating pill; HOR `sections/header.liquid`; restaurant `js/navigation.js` shrink | sticky, floating pill, shrink-on-scroll, announcement bar | two competing header systems in Mysore CSS |
| Mobile drawer | Prettyu `.mobile-drawer` (85% width, max 380px, slide from right, .35s); brev `js/animations.js` mobile menu; restaurant `js/navigation.js` (SVG path swap hamburger/X) | slide-in, dropdown | Prettyu sets `aria-hidden` but JS never toggles it |
| Modal / dialog | root `app.js` `.modal-overlay.active` (ESC and backdrop close); `dashboard.html` modal with `form-group/form-control`; Mysore search `role="dialog" aria-modal` | form modal, command palette | no focus trap |
| Lightbox | Prettyu `.lightbox-modal` plus `assets/js/main.js` | prev, next, ESC, arrow keys | |
| Accordion / FAQ | root `app.js` (max-height, single open); brev `js/animations.js` (scrollHeight, single open); Mysore `.faq-item.open` "FAQ vault" | single-open | class-based, mostly no `aria-expanded` |
| Tabs | `dashboard.html` `switchTab`; brev mood-tab configurator and occasion vertical tabs; Prettyu HD vs Airbrush compare tabs | horizontal, vertical, compare | |
| Carousel / slider | `index.html` scroll-snap carousel (320px cards, 46px buttons); root `app.js` testimonial slider; HOR hero fade slider | scroll-snap, fade | |
| Marquee | Prettyu (35s, pause on hover); brev slanted ribbon (rotate -1.5deg, 25s); NITKSAA agenda marquee | straight, slanted | |
| Countdown | NITKSAA hero card; root `app.js` | to date, fake 24h loop | root version resets to 24h, not a real deadline |
| Cart drawer | brev `js/animations.js` (WooCommerce AJAX fragments, `brevAddToCart`, `brev_remove_cart_item`, `brev_update_cart_quantity`); HOR `snippets/cart-drawer.liquid` (free-shipping bar) | Woo, Shopify | |
| Product card / PDP kit | HOR `snippets/product-card.liquid`, `sections/main-product.liquid`, `assets/theme.js` | macro zoom lens, finishing options, sticky purchase bar `pdpStickyBar`, blouse customizer drawer, currency selector | |
| Form controls | Prettyu `.form-control` (focus ring `rgba(197,168,128,.18)`); dashboard `.form-control` | text, select, textarea | select/grid overflow fix: `min-width:0; max-width:100%; text-overflow:ellipsis` |
| Table | dashboard tables with badges; brev science matrix table; Mysore comparison table | data, comparison | |
| KPI / stat card | `dashboard.html` (4 KPI cards); Prettyu 3-metric strip; Investoday hero price card | | numerals in sans |
| Charts | `dashboard.html` inline SVG area chart; speed progress bar | static decorative | hard-coded path |
| Progress | Mysore `#readingProgressBar`; NITKSAA scroll progress bar; dashboard speed bar | reading, scroll, linear | |
| Quick dock / action bar | Mysore mobile quick dock (5 SVG tabs, active detection); Investoday `.mobile-bar` (<= 800px); root `app.js` sticky bar after `scrollY>250`; Prettyu `.floating-whatsapp` (56px, `#25D366`); NITKSAA floating registration nudge | | |
| Command palette | Mysore `YoganagariSearch` Ctrl/Cmd+K over `search-index.json`, category pills, arrow and enter nav; `search.html` | | |
| Calculators / quiz | Mysore budget calculator (`CURRENCY_RATES`), 3-step matchmaker quiz (`.quiz-dot`), drishti explorer, moon-day calendar with ICS export | | |
| Timeline / steps / agenda | Mysore timeline, eight-limbs grid; Investoday agenda rows; NITKSAA agenda cards | | |
| Footer | Prettyu noir footer; NITKSAA title-block footer; HOR `sections/footer.liquid` | | footer links need `flex-wrap` (fixed in `progress.md`) |
| Cursor / WebGL FX | restaurant `quickTo` cursor ring (32/56/72px, "GO"/"VIEW" labels); brev `#bubble-canvas`, `#pointer-canvas`; demo-site `#cursor-trail-canvas`, Three.js torus-knot scene | | `cursor:none` on demo-site body |
| Motion helpers | magnetic button (restaurant 80px threshold, factor 0.38), 3D tilt (root `app.js` +-8deg), SVG noise grain (opacity .025 to .032), spotlight follow, SplitText | | |
| Skip link / landmarks | Mysore `.skip-link` plus `<main id="main-content">`; demo-site `.sr-only` skip link | | the only first-party skip links found |

## Layouts and page templates

| Template | Path | Structure |
|---|---|---|
| Workshop / webinar landing | `index.html` (root and `websites/aiui-forex-landing/`) | topbar with pulsing dot, dark glass hero with price card, 3-col cards, split panels, agenda rows, speaker card, partner box, scroll-snap carousel, final gradient CTA, mobile sticky bar, Event JSON-LD, Razorpay buttons |
| Convention / event page | `global-alumni-convention-2026.html` | transparent-to-navy-glass fixed header, hero with countdown, pillars, president letter, agenda with marquee, photo grid, past events collage, pricing cards plus FAQ, venue, final CTA, membership, title-block footer, mobile nav drawer, registration nudge, scroll progress, cursor glow. Single 3.2MB file because `tools/package_standalone_html.py` inlines images as base64 |
| Luxury service portfolio | `websites/prettyumakeovers/{index,about,services,portfolio,events,blog,contact}.html` and `wordpress-theme/` (12 PHP files) | announcement bar, hero (eyebrow, H1, mobile 2-col photo grid, trust pill, CTA pair, metric strip, desktop 2x2 bento), brand marquee, signature, services, group-booking noir section, portfolio teaser, testimonials, FAQ, footer |
| Editorial knowledge hub | `websites/mysore-yoga/*.html` (101 pages, same set in `projects/mysore-yoga/`), root `mysore-yoga.html` | notice bar, sticky header, arch hero, 12-col bento portal, directory (`shalas-directory.html`), quiz (`shala-matchmaker.html`), calculator (`gokulam-budget-cost-of-living-calculator.html`), search (`search.html`), articles index (`articles.html`), article pages with Article JSON-LD, FAQ vault, quick dock |
| Shopify OS 2.0 storefront | `websites/HOR/` | `layout/theme.liquid`, 14 sections, 9 snippets, `templates/*.json` (404, cart, collection, index, product), `config/settings_schema.json`, `locales/en.default.json`, 5 static preview pages |
| WordPress beverage brand | `websites/brev-theme/` | `front-page.php` (hero, marquee, mood configurator, science matrix, occasions tabs, reviews, FAQ), 11 page templates, `woocommerce/` overrides, Astra child theme |
| WordPress restaurant | `websites/restaurant-theme/` | `front-page.php`, `page-menu/about/blog/contact.php`, `single.php`, ScrollSmoother wrappers |
| Astro dark scroll site | `websites/demo-site/src/pages/index.astro` | hero, about, tasting, scrollytelling canvas, FAQ, Restaurant JSON-LD |
| Admin dashboard | `dashboard.html` | 260px sticky sidebar, header actions, 4 KPI cards, tabs (Overview, Sites, Domains, Settings), tables, modal, SVG chart |
| Mini admin | `websites/mysore-yoga/admin/index.html` plus `admin.js` | sidebar tabs, stats, STATIC_SHALAS seed, localStorage fallback keyed `yoganagari_*` |
| Legal and confirmation | `privacy-policy.html`, `refund-policy.html`, `terms-and-conditions.html`, `contact.html`, `thank-you.html` | long-form prose pages; thank-you has `popIn` animation, details-row card, Meta Pixel Purchase and Lead events |

Mandatory-page rule (`KNOWLEDGE_BASE.md` R1-R5): every site ships the legal set, a blog, a mobile pass and dummy content rules.

## UX patterns

- **Conversion**: sticky mobile CTA bar (Investoday `.mobile-bar`, root `app.js` after `scrollY>250`), floating WhatsApp button, repeated payment buttons (5 per page), registration nudge (NITKSAA), sticky purchase bar (HOR). Microcopy rule: "Let's talk" over "Contact Us", "See the work" over "Portfolio".
- **Lead capture**: quote form builds a `wa.me/...` payload with `encodeURIComponent` (Prettyu `assets/js/main.js`), `?service=` preselect; CRM mode in the Mysore admin fetches `/api/leads` and falls back to localStorage (`yoganagari_leads`).
- **Discovery**: Ctrl/Cmd+K command palette plus static `search-index.json`; filter bars; 3-step matchmaker quiz; budget calculator with multi-currency conversion; moon-day calendar with ICS export.
- **Navigation**: sticky blur header with scrolled state; 4-tier nav breakpoints; mobile quick dock; slide-in drawer; reading progress bar.
- **Motion**: Lenis (`@studio-freight/lenis ^1.0.42`, duration 1.2, lerp 0.08-0.12) with GSAP 3.12.5 (+ ScrollTrigger, ScrollSmoother, SplitText) on dark sites; easing `cubic-bezier(0.16,1,0.3,1)` is the house curve; section reveal, magnetic buttons, spotlight, tilt, marquee, clip-path curtain, canvas FX. Catalogue in `architecture/reusable_design_blueprints.md` (18 blueprints).
- **Sound**: Web Audio synthesis only (no assets): Om 136.1 Hz / 272.2 Hz with 4 Hz LFO, bell 432 / 864 Hz Q8, Tanpura (`YoganagariAudio`, `YoganagariTanpura` in `websites/mysore-yoga/app.js`).
- **Resilience**: `bootYogaApp()` wraps each initializer in try/catch; localStorage fallbacks for pure static hosts.
- **Analytics hooks**: GA4 custom events (`shala_filter_click`, `shala_matchmaker_complete`, `gokulam_budget_tier_select`, `archive_search_open`, `budget_calculator_*`); Meta Pixel on landing and thank-you.
- **Accessibility positives**: skip link plus `<main id="main-content">` (Mysore), 44-52px targets, `touch-action: manipulation`, `rel="noopener"`, label `for`. Documented MX/ARIA rules in `architecture/agent_optimized_interface_architecture.md` (autocomplete, `aria-invalid` plus `role="alert"`). Gaps listed under Inconsistencies.

## Content and copy

- **Voice**: premium, calm, concrete. Banned AI vocabulary (`gemini.md`): Revolutionize, Seamless, Unlock, Next-generation, Leverage, Dynamic, Empower, Transform, Cutting-edge, Game-changer, Delightful, Innovative. No em-dash or en-dash, no decorative quotes, zero emojis, zero tagline clutter, no technical jargon in the UI (Goa removed "Wikidata Q1171", "Direct Answer", "Archetypes").
- **Sacred Copy Mandate**: client copy, numbers and contacts are preserved verbatim during redesigns.
- **SEO and AEO content shape** (`KNOWLEDGE_BASE.md`, `architecture/mobile_first_interactive_seo_aeo.md`): 101-page pre-deploy gate (title 30-65 chars, meta description 70-165 chars, skip link, heading outline, JSON-LD `@graph`, AI-crawler `robots.txt` Allow rules, `llms.txt` and `llms-full.txt`, `search-index.json`). Vercel `cleanUrls` trap: canonical, `og:url`, sitemap, `llms.txt` and internal links must be extensionless or the page 308-loops.
- **Content types**: long-form guides and comparisons (Mysore 101 pages), event copy with prices and agenda (Investoday, NITKSAA), service and pricing menus (Prettyu), product storytelling (HOR, Brev), legal pages.
- **Copy defects in the repo**: see Inconsistencies (typo, wrong duration, emoji, decorative quotes).

## Localisation

- Languages: English with a Kannada headline layer on the Investoday page (Noto Sans Kannada fallback; code-mixed Kannada and English). HOR has `locales/en.default.json` only. No i18n framework, no `lang` switching, no RTL.
- Currency: HOR `assets/theme.js` `currencyRates` for INR, USD, GBP, EUR, AED with `toLocaleString('en-IN')`; Mysore `CURRENCY_RATES` multi-currency calculator. Rates are hard-coded constants.
- Numbers and dates: INR formatting, IST event times hard-coded in copy, ICS export for moon-day calendar.
- Cultural vocabulary is first-class content (Sanskrit terms, Vedic notice bar, kolam and temple-frieze SVG patterns) for the yoga site.

## Inconsistencies

Verified in code unless marked "doc".

1. **Google Fonts never load on Mysore pages.** `websites/mysore-yoga/styles.css` (and the identical `projects/mysore-yoga/styles.css`) places its only `@import url('https://fonts.googleapis.com/css2?family=Cinzel+Decorative...')` at line 114, after the `.site-header` rules at lines 1-107; browsers drop a late `@import`. None of the 101 HTML pages has a `fonts.googleapis` link. Playwright confirmed no loaded fonts and the screenshot shows a Georgia/Times headline. Marcellus, Rozha One, Cormorant and Outfit are specified but absent.
2. **Zero Emoji mandate violated**: pictograph emojis in `websites/brev-theme/front-page.php` (about 25 pictograph or glyph characters) and `page-mango-magic.php`, one in `functions.php`, one lock emoji in `websites/HOR/sections/virtual-concierge.liquid`, one speech-bubble emoji in the `index.html` agenda row. Unicode glyph icons (stars, check, cross, hamburger) stand in for inline SVG in HOR `product.html`, Prettyu `services.html` and the NITKSAA header.
3. **Dash ban not enforced**: em/en dash counts (index-page level) HOR 18/2, HOR product 19/4, Mysore index 12/3, root `index.html` 1/9, brev `page-mango-magic.php` 4 em dashes.
4. **Token duplication and drift**: ten independent palettes and font stacks; breakpoints 480/640/768/800/810/900/960/1024/1080/1200/1280/1360; naming schemes differ; radius, shadow and spacing re-declared per site. Prettyu `assets/css/style.css` has `--accent-rose` and `--shadow-glow`, `wordpress-theme/style.css` does not.
5. **Docs versus code drift**: HOR README and `settings_schema.json` (emerald, gold, wine) versus `theme.css` (black, paper, brass); HOR brand "House of Raas" (README, schema) versus "House of Royals" (`theme.css`, `theme.liquid`, screenshot); Prettyu README promises Lenis but code has 0 references; Prettyu H1 size differs between SOP (42/48px), 3-tier doc and progress log; `design-systems/registry.json` lists 30+ cloned libraries but only the registry and README are tracked (`.gitignore` excludes the clones) and the `custom-premium-rig` entry is absent; `KNOWLEDGE_BASE.md` links use `file:///d:/Dev/AG/...` Windows paths; many projects in `gemini.md` (Goa, Heal Fit Zone, Brandigo, TBD, Quadro, Ayur Drink, Bankiva, RxPro, MIT xPRO, Design Democracy, HypeMyFriend, U Digital) have schemas but no source in the repo.
6. **Patch-layer CSS**: 332 `!important` in the Mysore stylesheet; inline `<style id="card-spacing-guard">` contrast patches duplicated across pages; two header systems (`.site-header` universal block versus `.header-main`/`.nav-desktop`); Prettyu image-overlay forced white text; brev WooCommerce overrides. Components are not scoped.
7. **Accessibility gaps**: about 9-11 `aria-*` attributes per page on most sites; no `prefers-reduced-motion` despite marquees, tilt, spotlight, Lenis, ScrollSmoother and WebGL; modals without focus trapping; accordions not exposing `aria-expanded` (root `app.js`, brev); `cursor:none` on demo-site body; demo-site hides nav at 768px and below with no mobile menu implemented; clickable `<div>`/`<li onclick>` in `dashboard.html`; Prettyu drawer `aria-hidden` never toggled.
8. **Mock or unsafe UI**: `dashboard.html` chart is a static SVG whose path overshoots at the right edge; speed score and telemetry dots are derived from response time; table rows are built with `innerHTML` from `site.domain` and `site.id` (XSS risk); the page loads stored credentials into form inputs. Root `app.js` countdown resets to 24h. Razorpay inline `<form><script>` repeated 5 times per page; placeholder `AD_CONVERSION_ID` left in markup.
9. **Copy defects**: meta description typo "2nd Oct, 2026ust Online Financial Planning Workshop" (global-replace damage); body says "four-hour event" while the session is 7:00-8:30 PM (90 minutes); `.quote:before` uses a decorative curly quote contradicting the no-decorative-quotes rule.
10. **Layout defects in screenshots**: Prettyu hero has about 250px of empty space above the text at 1280x800 (`min-h-[calc(100vh-80px)]` plus centered flex) while docs claim a hero budget of 550px or less; NITKSAA nav links wrap to two lines at 1280px; dashboard header buttons wrap at 1280px.
11. **Orphaned and duplicated assets**: `styles.css` and `app.js` (root and `websites/aiui-forex-landing/`) are not linked by `index.html`; root, `projects/` and `websites/` mirror each other (Dual Directory Sync) so every change is made twice; zips committed (`websites/restaurant-theme.zip`, `websites/prettyumakeovers/pretty-u-makeovers-theme.zip`, `websites/HOR/HOR-luxury-saree-shopify-theme.zip`); a 3.2MB base64 single-file HTML.
12. **Banned font still shipped**: brev-theme uses Fraunces as display font despite the KB ban on Fraunces defaults.

## Module inventory

Scores: reuse 1-5 (how widely a fresh app would want it), maturity 1-5 (evidence of use, completeness). Coupling = how much it depends on its source site's content, markup or backend.

| id | category | paths | reuse | maturity | coupling | effort |
|---|---|---|---|---|---|---|
| design-language-anti-ai-ruleset | design-tokens-theme | `KNOWLEDGE_BASE.md`<br>`gemini.md`<br>`architecture/tech_stack_and_design_standards.md`<br>`architecture/award_winning_site_analysis.md`<br>(+1 more) | 5 | 4 | low | S |
| token-preset-mysore-khadi-terracotta | design-tokens-theme | `websites/mysore-yoga/styles.css`<br>`projects/mysore-yoga/styles.css` | 3 | 4 | medium | M |
| token-preset-luxury-light-alabaster-gold | design-tokens-theme | `websites/prettyumakeovers/assets/css/style.css`<br>`websites/prettyumakeovers/wordpress-theme/style.css`<br>`websites/prettyumakeovers/index.html` | 4 | 4 | low | S |
| token-preset-dark-premium-family | design-tokens-theme | `websites/brev-theme/tailwind.config.js`<br>`websites/brev-theme/src/input.css`<br>`websites/restaurant-theme/tailwind.config.js`<br>`websites/restaurant-theme/src/input.css`<br>(+1 more) | 4 | 3 | low | S |
| token-preset-linear-ops-dark-admin | design-tokens-theme | `dashboard.html` | 4 | 3 | low | S |
| token-preset-workshop-blue-and-cyber-glass | design-tokens-theme | `index.html`<br>`websites/aiui-forex-landing/index.html`<br>`styles.css`<br>`websites/aiui-forex-landing/styles.css` | 3 | 3 | medium | S |
| token-preset-event-navy-teal-amber | design-tokens-theme | `global-alumni-convention-2026.html` | 3 | 3 | medium | S |
| token-preset-quiet-luxury-hor | design-tokens-theme | `websites/HOR/assets/theme.css`<br>`websites/HOR/config/settings_schema.json`<br>`websites/HOR/layout/theme.liquid` | 3 | 3 | medium | S |
| button-badge-pill-set | ui-component | `websites/prettyumakeovers/assets/css/style.css`<br>`websites/mysore-yoga/styles.css`<br>`websites/brev-theme/src/input.css`<br>`websites/HOR/assets/theme.css`<br>(+1 more) | 5 | 4 | low | S |
| glass-spotlight-bezel-card-kit | ui-component | `styles.css`<br>`websites/brev-theme/src/input.css`<br>`websites/restaurant-theme/src/input.css`<br>`websites/demo-site/src/styles/global.css`<br>(+2 more) | 5 | 4 | low | S |
| accordion-faq-component | ui-component | `app.js`<br>`websites/brev-theme/js/animations.js`<br>`websites/mysore-yoga/app.js`<br>`websites/mysore-yoga/styles.css` | 5 | 3 | low | S |
| modal-dialog-overlay | ui-component | `app.js`<br>`styles.css`<br>`dashboard.html`<br>`websites/mysore-yoga/app.js` | 5 | 3 | low | S |
| lightbox-gallery-with-filter-pills | ui-component | `websites/prettyumakeovers/assets/js/main.js`<br>`websites/prettyumakeovers/assets/css/style.css`<br>`websites/prettyumakeovers/portfolio.html` | 4 | 3 | low | S |
| responsive-nav-header-and-drawer | app-shell-desktop-mobile | `websites/prettyumakeovers/assets/css/style.css`<br>`websites/prettyumakeovers/assets/js/main.js`<br>`websites/mysore-yoga/styles.css`<br>`websites/brev-theme/header.php`<br>(+2 more) | 5 | 4 | medium | M |
| mobile-action-surfaces | app-shell-desktop-mobile | `websites/mysore-yoga/app.js`<br>`websites/mysore-yoga/styles.css`<br>`index.html`<br>`app.js`<br>(+3 more) | 5 | 4 | medium | S |
| marquee-countdown-progress-widgets | ui-component | `websites/prettyumakeovers/assets/css/style.css`<br>`websites/brev-theme/src/input.css`<br>`global-alumni-convention-2026.html`<br>`app.js`<br>(+1 more) | 4 | 3 | low | S |
| scroll-snap-carousel-testimonials | ui-component | `index.html`<br>`app.js`<br>`websites/HOR/assets/theme.js` | 4 | 3 | low | S |
| motion-rig-lenis-gsap | ui-component | `websites/restaurant-theme/js/animations.js`<br>`websites/restaurant-theme/js/navigation.js`<br>`websites/demo-site/src/pages/index.astro`<br>`websites/brev-theme/js/animations.js`<br>(+2 more) | 5 | 3 | medium | M |
| webgl-canvas-fx | ui-component | `websites/brev-theme/js/animations.js`<br>`websites/demo-site/src/pages/index.astro`<br>`websites/demo-site/src/styles/global.css`<br>`architecture/webgl_performance_optimization_sop.md` | 3 | 2 | medium | M |
| web-audio-procedural-sound-engine | ui-component | `websites/mysore-yoga/app.js`<br>`projects/mysore-yoga/app.js` | 2 | 3 | medium | S |
| command-palette-search-index | search-filtering | `websites/mysore-yoga/app.js`<br>`websites/mysore-yoga/search.html`<br>`websites/mysore-yoga/search-index.json`<br>`projects/mysore-yoga/search-index.json` | 5 | 4 | medium | M |
| multi-step-quiz-matchmaker | forms-validation | `websites/mysore-yoga/shala-matchmaker.html`<br>`websites/mysore-yoga/app.js`<br>`websites/mysore-yoga/styles.css` | 4 | 3 | medium | M |
| budget-currency-calculator | ui-component | `websites/mysore-yoga/gokulam-budget-cost-of-living-calculator.html`<br>`websites/mysore-yoga/app.js`<br>`findings.md` | 4 | 3 | medium | S |
| quote-form-whatsapp-dispatch | forms-validation | `websites/prettyumakeovers/assets/js/main.js`<br>`websites/prettyumakeovers/contact.html`<br>`websites/prettyumakeovers/assets/css/style.css` | 5 | 3 | low | S |
| dual-mode-lead-crud-admin | admin-console | `websites/mysore-yoga/admin/index.html`<br>`websites/mysore-yoga/admin/admin.js`<br>`projects/mysore-yoga/admin/admin.js` | 3 | 2 | high | M |
| admin-dashboard-shell-linear-dark | admin-console | `dashboard.html`<br>`architecture/schema/inventory_schema.json` | 4 | 3 | medium | M |
| kpi-table-chart-telemetry-widgets | analytics-reporting | `dashboard.html` | 4 | 2 | medium | M |
| landing-page-section-kit-workshop | layout-page-template | `index.html`<br>`websites/aiui-forex-landing/index.html` | 4 | 4 | medium | M |
| event-convention-page-template | layout-page-template | `global-alumni-convention-2026.html`<br>`tools/package_standalone_html.py` | 3 | 3 | high | M |
| luxury-service-portfolio-site-template | layout-page-template | `websites/prettyumakeovers/index.html`<br>`websites/prettyumakeovers/about.html`<br>`websites/prettyumakeovers/services.html`<br>`websites/prettyumakeovers/portfolio.html`<br>(+5 more) | 4 | 4 | medium | M |
| editorial-knowledge-hub-template | layout-page-template | `websites/mysore-yoga/index.html`<br>`websites/mysore-yoga/articles.html`<br>`websites/mysore-yoga/shalas-directory.html`<br>`websites/mysore-yoga/about.html`<br>(+4 more) | 4 | 4 | high | L |
| legal-and-thank-you-page-set | layout-page-template | `privacy-policy.html`<br>`refund-policy.html`<br>`terms-and-conditions.html`<br>`contact.html`<br>(+1 more) | 5 | 3 | medium | S |
| seo-geo-head-kit | content-seo-marketing | `websites/mysore-yoga/llms.txt`<br>`websites/mysore-yoga/llms-full.txt`<br>`websites/mysore-yoga/robots.txt`<br>`websites/mysore-yoga/sitemap.xml`<br>(+6 more) | 5 | 4 | low | M |
| copy-voice-and-banned-vocabulary-rules | content-seo-marketing | `gemini.md`<br>`KNOWLEDGE_BASE.md`<br>`architecture/award_winning_site_analysis.md` | 5 | 3 | low | S |
| wordpress-tailwind-theme-scaffold | layout-page-template | `websites/brev-theme/package.json`<br>`websites/brev-theme/tailwind.config.js`<br>`websites/brev-theme/src/input.css`<br>`websites/brev-theme/functions.php`<br>(+6 more) | 4 | 3 | medium | M |
| woocommerce-dark-overrides-and-cart-drawer | domain-vertical | `websites/brev-theme/src/input.css`<br>`websites/brev-theme/woocommerce/archive-product.php`<br>`websites/brev-theme/woocommerce/content-single-product.php`<br>`websites/brev-theme/page-checkout.php`<br>(+1 more) | 3 | 3 | medium | M |
| shopify-os2-luxury-saree-theme | domain-vertical | `websites/HOR/layout/theme.liquid`<br>`websites/HOR/sections`<br>`websites/HOR/snippets`<br>`websites/HOR/templates`<br>(+5 more) | 3 | 3 | medium | L |
| astro-dark-scroll-site-starter | layout-page-template | `websites/demo-site/package.json`<br>`websites/demo-site/src/pages/index.astro`<br>`websites/demo-site/src/styles/global.css` | 3 | 2 | low | M |
| reusable-design-blueprints-catalog | dev-process-agents | `architecture/reusable_design_blueprints.md`<br>`architecture/motion_and_webgl_choreography.md`<br>`architecture/tutorial_3d_scroll_effects.md`<br>`architecture/tutorial_framer_motion_scroll.md`<br>(+2 more) | 5 | 3 | low | S |
| ux-a11y-cwv-standards-pack | testing-qa | `architecture/agent_optimized_interface_architecture.md`<br>`architecture/core_web_vitals_mobile_spec.md`<br>`architecture/prettyu_luxury_beauty_portfolio_sop.md`<br>`architecture/mobile_first_interactive_seo_aeo.md` | 5 | 3 | low | S |

## Module notes

Ordering follows how a Foundry builder would consume them: tokens first, then primitives, then shells and templates, then rules.

**Tokens (design-tokens-theme).** Treat T1 to T10 as shipped presets of one token contract rather than ten forks. Suggested contract: primitives (`--color-*` scale), semantic (`--bg`, `--surface`, `--ink`, `--ink-muted`, `--accent`, `--accent-hover`, `--hairline`), component (`--btn-*`, `--card-*`), plus `--font-display`, `--font-body`, `--radius-sm/md/lg/pill`, `--shadow-1/2/3`, `--ease-out-expo`, `--container-max`. Emit CSS variables and a Tailwind preset from one JSON. The strongest ready-made presets are `token-preset-luxury-light-alabaster-gold` (cleanest, fully variable-driven, 4/8/16/pill radii, 3 shadow steps) and `token-preset-dark-premium-family` (three dark families sharing canvas, surface, hairline-at-8%-white and one accent). `token-preset-mysore-khadi-terracotta` is the richest but must be extracted from a 3420-line stylesheet and its font loading fixed first. `token-preset-quiet-luxury-hor` needs the Shopify `settings_schema.json` wired to CSS variables through a `{% style %}` block in `layout/theme.liquid` (today it is not). Add `data-theme` plus `prefers-color-scheme` as a new capability; nothing here provides it.

**design-language-anti-ai-ruleset.** The most valuable single asset. Convert prose to machine checks: forbid raw `#fff`/gray backgrounds, require tracked uppercase, enforce 44px targets, enforce `@media (hover:hover)` for hover rules, require `clamp()` for headings, forbid `h-screen`. Add the repo's own violations (emojis, dashes, late `@import`, missing `prefers-reduced-motion`, missing `aria-expanded`) as lint failures, because the repo shows the rules decay without enforcement.

**UI primitives (ui-component).** Buttons, badges and pills (`button-badge-pill-set`) and cards (`glass-spotlight-bezel-card-kit`) are pure CSS and can be extracted by renaming selectors to token-driven classes. Accordion, modal and lightbox exist as bespoke JS in several sites; unify into one accessible implementation each (button with `aria-expanded` and `aria-controls`, `<dialog>` or focus trap, Escape and backdrop close, reduced-motion aware, the grid-rows transition instead of `max-height` from `scrollHeight`). `motion-rig-lenis-gsap` bundles Lenis, ScrollSmoother, magnetic button, cursor ring and tilt; wrap every effect in a `prefers-reduced-motion` and `(hover:hover) and (pointer:fine)` gate (the repo has neither). Vendored minified GSAP plugins live in `websites/restaurant-theme/js/`; confirm licence and version before reuse. `web-audio-procedural-sound-engine` is niche (devotional tones) but a good pattern for asset-free sound.

**Shells and navigation (app-shell-desktop-mobile).** `responsive-nav-header-and-drawer` has five independent implementations; the Prettyu one (sticky blur, scrolled shadow, gold underline, 85%-width drawer) is the cleanest base, the brev floating pill is the premium dark variant. `mobile-action-surfaces` collects the conversion widgets (quick dock, sticky CTA bar, floating WhatsApp, registration nudge, sticky purchase bar) that mark this agency's mobile-first, WhatsApp-first style. `admin-dashboard-shell-linear-dark` is a ready sidebar plus KPI plus table plus modal shell but its data layer is mock and unsafe (`innerHTML` from data); port markup and tokens, rebuild the data binding.

**Forms and calculators.** `quote-form-whatsapp-dispatch` is the main conversion form: client-side validation, WhatsApp deep link, `?service=` preselect; add honeypot and optional webhook. `multi-step-quiz-matchmaker` and `budget-currency-calculator` are domain-flavoured but structurally generic (stepper with dots, option cards, scored result; tier buttons, currency conversion). Replace hard-coded `CURRENCY_RATES` and `currencyRates` with a fetched or configured table.

**Search.** `command-palette-search-index` is a generic pattern: a build step writes `search-index.json`, a modal with category pills and arrow navigation reads it. Keep the index generator in the platform lens; the UI is reusable as is.

**Layout templates.** `landing-page-section-kit-workshop`, `luxury-service-portfolio-site-template`, `event-convention-page-template` and `editorial-knowledge-hub-template` are page-level blueprints with strong section order but copy and imagery baked in. To make them Foundry templates, move copy to a content schema (the repo already has Schema.org JSON-LD and `gemini.md` data schemas), keep section components, and drop client names, prices and contacts. The legal and thank-you set is the quickest win (reuse 5) once the Investoday wording is parameterised.

**Stack scaffolds.** `wordpress-tailwind-theme-scaffold` (Tailwind 3.4 build from `src/input.css`, PHP templates, `functions.php`) is the common spine of brev, restaurant and Prettyu themes; `astro-dark-scroll-site-starter` is the only modern-framework starter and is thin. `woocommerce-dark-overrides-and-cart-drawer` and `shopify-os2-luxury-saree-theme` are commerce verticals; the Shopify theme is the most complete (14 sections, 9 snippets, 5 JSON templates, settings schema, locale file, packager), but its settings are not wired and the brand name is inconsistent.

**Content and process.** `seo-geo-head-kit`, `copy-voice-and-banned-vocabulary-rules`, `reusable-design-blueprints-catalog` and `ux-a11y-cwv-standards-pack` are documents and small files rather than code, but they are the agency's accumulated judgement and are cheap to turn into checklists, prompts and templates. The 101-page SEO, GEO and SXO gate and the Vercel `cleanUrls` canonical trap are the highest-leverage content rules.

**Evidence levels.** Fully read: `dashboard.html`, `index.html`, `global-alumni-convention-2026.html`, root `app.js`, Prettyu CSS and JS, HOR `theme.css` and `theme.js` (tokens and structure), brev `tailwind.config.js`, `src/input.css`, `header.php`, `js/animations.js`, restaurant JS and Tailwind config, demo-site `global.css` and `index.astro`, Mysore `styles.css` tokens and `app.js` structure. Only skimmed by name or head: `websites/mysore-yoga/admin/admin.js` (first 120 lines), `tools/*` (names and the `ssh_password` references only), `architecture/reusable_design_blueprints.md` (outline), HOR section and snippet bodies, brev `page-*.php`, the 101 Mysore article pages beyond the template pattern.

## Coverage

Surveyed through the experience lens: all root HTML templates (index, dashboard, thank-you, contact, privacy, refund, terms, global-alumni-convention-2026), root styles.css and app.js, websites/prettyumakeovers (static pages, assets/css and js, WordPress theme file list), websites/mysore-yoga and its projects/ mirror (styles.css tokens, app.js structure, admin head, page list), websites/HOR (theme.css, theme.js, schema, file list), websites/brev-theme and websites/restaurant-theme (Tailwind configs, input.css, JS, header and front-page), websites/demo-site, websites/aiui-forex-landing (identical to root), and the docs KNOWLEDGE_BASE.md, gemini.md (invariant sections), findings.md, progress.md, task_plan.md, architecture/*.md, design-systems/README.md and registry.json. Top-level directories in git ls-files and their treatment: websites/prettyumakeovers/wordpress-theme (86 files) and websites/prettyumakeovers/assets (74) covered by token-preset-luxury-light-alabaster-gold, luxury-service-portfolio-site-template and wordpress-tailwind-theme-scaffold (images and 12 brand SVG logos not opened); websites/mysore-yoga/assets (56) and projects/mysore-yoga/assets (56) are images and SVG patterns, not opened; websites/brev-theme/images (20) and websites/restaurant-theme/images (7) are images, skipped; websites/HOR/sections (14), snippets (9), templates (5), config (2) and assets (13) covered by shopify-os2-luxury-saree-theme (section and snippet bodies only sampled by name); websites/aiui-forex-landing/assets (10) images; websites/demo-site (public, src, .vscode) covered by astro-dark-scroll-site-starter; websites/restaurant-theme js (6) covered by motion-rig-lenis-gsap; the 101 Mysore article pages were sampled by template pattern, not read one by one. Not covered here and left to the platform lens: tools/ (47 Python scripts: SEO optimizer, GA4 deploy, uptime and domain checks, theme packagers, Playwright verifiers, gallery fixers, setup_wordpress.py, telegram_alerts.py), server.js, Dockerfile, docker-compose.yml, entrypoint.sh, railway.json, vercel.json, .htaccess, requirements.txt, package.json and lockfiles, inventory.json and architecture/schema, architecture SOPs on monitoring, WordPress audit and integration. Skipped binaries and artefacts: root assets/ (about 65 JPG, PNG, SVG, WEBP images and logos), committed zips (websites/restaurant-theme.zip, websites/prettyumakeovers/pretty-u-makeovers-theme.zip, websites/HOR/HOR-luxury-saree-shopify-theme.zip), .tmp/ scrape output (scraped_lp.html, scraped_lp.txt, extract.py), package-lock.json files. Not in the repo: the cloned design-systems libraries (gitignored; only README.md and registry.json tracked) and the source of the many replicated projects described only in gemini.md schemas (Goa City OS, Heal Fit Zone, Brandigo, TBD Studio, Quadro, Ayur Drink, Bankiva, RxPro, MIT xPRO, Design Democracy, HypeMyFriend, U Digital, Mysuru WordPress theme). Six screenshots at 1280x800 are in docs/portfolio/web-design/shots/. Meta Pixel ids, Razorpay button ids and the GA4 measurement id are public client identifiers, not recorded as secrets; inventory.json holds committed SSH passwords (path and kind recorded in secrets_found, values not copied). Mobile and tablet widths, dark-mode and reduced-motion behaviour were verified by code search, not by rendering.
