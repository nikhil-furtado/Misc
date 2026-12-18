# Design Democracy 2026 (dd): experience lens

Repo: `/home/user/dd` (read-only survey). Lens: experience (look, feel, interaction, copy). Rendered and probed in headless Chromium 1440px and 390px; screenshots in `shots/` (01 home sticky nav, 02 cards, 03 table, 04 floor plans, 05 partners accordion, 06 directory mobile).

Docs available: README.md only. No CLAUDE.md, AGENTS.md, DESIGN.md, PRD or architecture docs exist, so every rule below is inferred from code and rendering, not from a brand guide.

## Design language

**What it is.** One repo, two visual personalities that share a brand red and a gold accent.

1. **Festival home (`index.html`, `styles.css`, `app.js`): editorial gallery.** White canvas, charcoal ink (#1E1E1E), one saturated rust band (#A6362C) for the announcement ticker and the Partners block, photography-led. Display type is enormous and uppercase (Uncut Sans 700, 155px/150px H1 at 1440 wide, 80px section H2s); body is small Roboto (15-17px). Corners are square (buttons, cards, images have no radius), shadows are almost absent (`shadow-sm` on Instagram frames only), separation is by whitespace (40/60/120px section rhythm) and 1px hairlines (#9F9E9E at 50-80%). Motion is calm and kinetic: a 25s CSS marquee, 1000ms crossfade hero, 500ms image zoom (scale 1.05) on hover, expo-out nav and drawer. Personality: confident, curatorial, "architecture magazine".
2. **Exhibitor directory (`exhibitors.html`): dark ops console.** #121212 canvas, #191919 cards with 12px radius and a 3px hover lift, mono (SFMono/Menlo) numerals and stall chips, pill badges colour-coded by hall and sponsor tier, gold numerals and links, rust primary buttons. Density is compact (12px body, 10-11px chips). Personality: technical, data-forward, slightly "mission control" (a code comment calls the stat strip "Telemetry Counters").

**Target audience.** Architects, interior designers, brands and exhibitors, trade visitors and design enthusiasts attending Design Democracy at HITEX Exhibition Centre, Hyderabad, 18-20 September 2026 (stats shown: 15K+ visitors, 204+ exhibitors, 10 keynote speakers). Copy addresses visitors ("Book Passes", "Visitor Information") and exhibitors/partners (tiered sponsor accordion).

**Brand rules (inferred).**
- Logo: multi-colour stacked-block mark (`assets/images/logo.png` 255x145 with "Design Democracy(R) HYDERABAD 2026" wordmark; `sticky-logo.svg` 94x33 horizontal mark). Mark colours extracted from the SVG: #E76181, #F6B401, #E84F00, #E97800, #80B8B6, #2D9D39, #96A514, #02808B, #027980, #A6362C, #E90F13.
- UI uses only rust, charcoal, gold, grey and per-category kicker colours (pink #E76181 for DD Talks and Special Exhibitions, rust for DD Focus, teal #027980 for Magazine).
- Headings and CTAs are always UPPERCASE; body is sentence case. Buttons are rectangular, charcoal, never rounded.
- Footer tagline: "CELEBRATING THE FUTURE OF ARCHITECTURE AND DESIGN." in Uncut Sans 800 over a photo.

**Provenance caveat.** The home page is a static reconstruction of a live Next.js + WordPress-headless site (`admin.designdemocracy.in/wp-content` image URLs, `_next/static/media` paths, `roboto_cb6f8954-module__...` next/font class names); the directory page is hand-written and its footer link literally says "Home Clone" / "Official Live Site". Brand assets belong to Design Democracy / Le Hesthia Design LLP (footer copyright) and must not be copied into Foundry.

## Tokens

All values below were read from the files named in the Where column or measured with `getComputedStyle` in Chromium.

### Colour: light editorial page

| Token / role | Value | Where defined | Notes |
|---|---|---|---|
| --color-rust (brand primary) | #A6362C | styles.css:23; bg-[#A6362C] index.html:60,99 | Announcement bar, Partners band, DD Focus kicker, link hover. White on rust 6.59:1 |
| --color-charcoal (ink, primary button) | #1E1E1E | styles.css:24; text-[#1E1E1E] x219 | Body text, button bg. hover #1a1a1a, active #0d0d0d. 16.67:1 on white |
| --color-neutral-dark (secondary ink) | #2C2C2C | styles.css:25 | Input text, footer meta (13.97:1) |
| --color-gold (accent) | #F6B401 | styles.css:26; app.js:120 | Active hero dot, special-exhibition overlay text, play fallback. 1.83:1 on white (dark surfaces only). `.font-uncut{color:#f6b401!important}` also defined |
| --color-subtle-gray (muted) | #9F9E9E | styles.css:27 | Footer headings, bylines, counters, placeholder, hairlines (#9F9E9E80 / #9F9E9ECC). 2.67:1 on white (fails AA) |
| secondary text | #3A3A3B | arbitrary x24 | Footer links, gallery captions (11.36:1) |
| kicker pink | #E76181 | arbitrary x32 | DD Talks, Special Exhibitions kicker (3.27:1, fails AA at 10-12px) |
| kicker teal | #027980 | arbitrary x5 | Magazine kicker, Instagram handle hover (hover #00B4A6 also compiled). 5.19:1 |
| YouTube red | #E90F13 | arbitrary x2 | Subscribe button; hover #c00d11, active #a00a0e; play button hover #FF0000; play bg #212121 at 80% |
| warm white | #FFFEFA | arbitrary | Footer tagline and placeholder tint |
| legal text | #666E7A | arbitrary | Footer legal paragraph (5.15:1) |
| success | #2e7d32 | app.js:311 | Newsletter 'SUBSCRIBED' state (inline JS colour) |
| scrims | black/10, /30, /40, /90 | Tailwind opacity | Hero overlay 10%, Instagram loader 30%, special-exhibition overlay 40%, video modal 90% |
| frosted nav | rgba(255,255,255,0.92) + blur(12px) + 1px rgba(0,0,0,0.06) border | styles.css:87-95 | Sticky nav visible state |
| skeleton | gray-100 (#f3f4f6) | Tailwind | animate-pulse blocks; border gray-100/200 on frames |

Not defined: semantic info/warning/danger tokens, chart series colours (the repo has no charts).

### Colour: dark directory page (`exhibitors.html` inline `tailwind.config` plus arbitrary hex)

| Token / role | Value | Where | Notes |
|---|---|---|---|
| ddRed (primary) | #A6362C | exhibitors.html:16 | Primary buttons, active toggle, strip bg; hover ddRedHover #8c2c23. Text on #121212 only 2.84:1 |
| ddGold (accent) | #F6B401 | exhibitors.html:20 | Icons, Halls counter, hostname links, avatar letters (9.58:1 on #191919) |
| ddCharcoal / ddDark / ddSurface / ddStone / ddBorder | #1E1E1E / #141414 / #1F1F1F / #FAFAF8 / #2E2E2E | exhibitors.html:18-24 | Defined but each used once (in the config only) |
| canvas | #121212 | body bg-[#121212] | Page background; inputs also #121212 |
| header / controls | #171717 | header, sticky console | Header at 95% opacity + backdrop-blur-md |
| table / card / hero | #181818 / #191919 / #1A1A1A to #121212 | arbitrary | Table wrapper, card, hero gradient (to-b) |
| footer / scrollbar track | #141414 | arbitrary + CSS | Footer bg; scrollbar track |
| chips / hover | #262626, #222, #252525, #2A2A2A, #1E1E1E | arbitrary | Chip bg, tab hover, role-chip active |
| borders | #242424, #262626, #2B2B2B, #2E2E2E, #333, #3A3A3A, #444 | arbitrary | 7 different border greys; #444 is card hover |
| text | #E0E0E0 body; white headings; gray-300 #D1D5DB; gray-400 #9CA3AF; gray-500 #6B7280 | Tailwind | gray-500 on #121212 is 3.88:1 (fails AA) |
| scrollbar | 8px; thumb #333 radius 4px; hover #A6362C | exhibitors.html:53-56 | Custom WebKit scrollbar |

Semantic badge hues (all `bg-{c}-900/30 text-{c}-300 border-{c}-800/50`, from `getHallBadgeClass`, exhibitors.html:368-376): Hall A blue, Hall B amber, Hall C emerald, Hall D rose, default gray-800. Role pills (`getRoleBadge`, :378-396, `/20` bg, `/40` border): Title amber, Platinum slate, Gold yellow, Associate/Silver cyan, other headline roles purple.

### Typography

| Role | Family | Weight | Size / line-height | Tracking / transform | Where |
|---|---|---|---|---|---|
| Display H1 | Uncut Sans | 700 | 3.25rem/60px; md 6.25rem/100px; lg 9.6875rem/150px (155px/150px at 1440) | 0; md +0.03em then 0 at lg; uppercase; word-spacing .05em, md .4em | index.html:84 h1.home-intro-heading |
| Section H2 XL | Uncut Sans | 700 | 2.1875rem/35px; md 5rem/5rem (4.375rem/70px and 3.75rem/60px variants) | -0.03em mobile, 0 md; uppercase | Voices, Special Exhibitions, Focus, Partners, Follow, Throwback |
| Section H2 L | Uncut Sans | 700 | 1.5625rem/25px; md 3.125rem/3.125rem | -0.03em mobile, 0 md; uppercase | DD Talks, Magazine, Newsroom |
| Section H3 / newsletter title | Uncut Sans | 700 | 2.1875rem/35px; md 3.125rem/50px (Fresh Perspectives 2.5rem/40px, 2.8125rem/45px, 3.125rem/50px) | -0.03em then 0; uppercase | Footer 'STAY UPDATED', Magazine |
| Partner tier | Uncut Sans | 700 | 1.375rem/30px (22px) | uppercase | #partner-header-* |
| Card title / name | Roboto | 700 | 0.9375rem/1.1875rem; md 1.0625rem/1.3125rem | 0 | ~180 uses |
| Card body / role | Roboto | 400 | 0.9375rem/1.1875rem; md 1.0625rem/1.3125rem; line-clamp-1/2 | 0 | ~180 uses |
| Kicker | Uncut Sans | 600 | 0.625rem/1; md 0.75rem (12px) | uppercase | Series labels |
| Byline / meta | Roboto | 400 | 0.8125rem; md 0.9375rem / 100% | 0 | #9F9E9E |
| Button | Roboto | 700 | 14px/1; md 16px/1 (0.9375rem red variant) | +0.02em; uppercase | Padding 15x10, md 16x12 |
| Menu toggle | Roboto | 800 | 1rem/1 | 0 | 'MENU' + 14px icon |
| Announcement | Roboto | 700 | 12px | +0.1em; uppercase | index.html:60 |
| Footer link / header | Roboto | 400 / 700 | 0.875rem/20.8px; 0.75rem/100% | -0.16px; +0.02em uppercase | Columns |
| Footer tagline | Uncut Sans | 800 | 16px (mobile) / 17px, line-height 17px | uppercase | Banner overlay |
| Counter n/N | Helvetica/Arial | 400 | 1.125rem/100% | underline, #9F9E9E | Carousels |
| Directory H1 | Uncut Sans | 700 | text-2xl 24px; sm 36px, leading-tight | tracking-tight | exhibitors.html:122 |
| Directory card title | Uncut Sans | 700 | 16px, leading-snug | none | h3 in renderCards |
| Directory body / chips | Roboto | 400-600 | 12px; chips 10px/11px | tracking-wider uppercase on pills | Tailwind text-xs, text-[10px], text-[11px] |
| Directory numerals | SFMono / Menlo / Monaco / Consolas | 700 | 20px counters; 12px stall chip; 11px hostname | tracking-wider on stall chip | font-mono (no tabular-nums anywhere) |

Fallbacks: `Roboto Fallback` (local Arial, ascent 92.98%, descent 24.47%, size-adjust 99.78%) and `uncutSans Fallback` (ascent 94.64%, descent 23.05%, size-adjust 101.97%). Font-weights loaded: Uncut Sans 100-900 variable; Roboto 300/400/500/700/900 faces.

### Spacing and layout rhythm

| Token | Value | Evidence |
|---|---|---|
| Page gutter (light) | 20px mobile; md 30px; lg 40px (footer/partners md 60px; xl nav 40px) | px-[20px] md:px-[30px] lg:px-[40px] x35/x20/x20 |
| Section vertical rhythm | pb 40px mobile; 60px; md 120px; spacer divs h-[60px] md:h-[120px] | pb-[40px] x12, py-[60px], md:pb-[120px] |
| Card internals | gap 2px (title/byline), 6px (image/text) md 8px | gap-[6px] md:gap-[8px] x188 |
| Carousel gap | 20px mobile and DD Focus; 18px speakers desktop; 30px Instagram md; 110px logo wall; 80px marquee | gap-[20px], app.js:173 |
| Raw scale in use | 2, 3, 4, 5, 6, 8, 10, 15, 18, 20, 25, 30, 35, 40, 50, 60, 70, 80, 95, 110, 120, 204 px | arbitrary values (a 5px/10px cadence, no named scale) |
| Fixed bars | Announcement 30px; sticky nav top 30px (56px tall measured); hero 100vh | h-[30px], style top:30px |
| Directory container | max-w-7xl (1280px); px-4 sm:px-6 lg:px-8 (16/24/32px); card grid gap-5 (20px) 1/2/3 cols | exhibitors.html |
| Directory control sizes | py-1.5 chips, py-2.5 inputs, py-3 table rows, p-5 cards | Tailwind default scale |
| Footer container | max-w-[1600px]; md px 60px | index.html:123 |

### Radius, borders, shadows, elevation

| Token | Light page | Dark page |
|---|---|---|
| Radius | 0 for buttons, cards, images; rounded-sm (2px) x7 Instagram frames; rounded-2xl (16px) play button; rounded-lg (8px) video modal; rounded-full spinner and close button | rounded-full pills, avatars (16); rounded-lg 8px buttons/inputs (12); rounded 4px tabs/kbd (10); rounded-xl 12px cards/panels (5); rounded-2xl map container; rounded-md stall chip; --radius .5rem (shadcn, unused) |
| Borders | 1px black on focus-image frames; border-black on newsletter input; #9F9E9E80 footer rule; 1px #9F9E9ECC tier separators; gray-100/200 hairlines | 1px greys #2B2B2B (containers), #333 (inputs/chips), #3A3A3A (buttons), #444 (card hover), #262626 (dividers), #242424 (footer/map) |
| Shadow | shadow-sm on reel frames; shadow-2xl modal; drawer open `0 20px 40px rgba(0,0,0,.15)`; nav uses border instead of shadow | card hover `0 12px 24px -10px rgba(0,0,0,.5)`; shadow-sm buttons; shadow-lg controls; shadow-xl table; shadow-2xl map image |
| z-index | 0/10/20 slides, pager, overlays; 40 sticky nav; 50 announcement; 60 drawer; 100 video modal (z-[110], z-[120] compiled, unused) | 30 controls; 40 header; 50 strip |

### Motion

| Name | Duration / easing | Where | Reality check |
|---|---|---|---|
| Sticky nav reveal | CSS 280ms cubic-bezier(0.16,1,0.3,1); inline opacity 250ms ease-in-out | styles.css:84; index.html:81 | Inline wins: measured 'opacity 0.25s ease-in-out'; transform and background snap |
| Drawer slide | CSS 380ms expo-out; inline 400ms ease-in-out + visibility 400ms step-end | styles.css:99; index.html:82 | Open animation is invisible (visibility hidden for 400ms) |
| Hero crossfade | duration-1000 ease-in-out (cubic-bezier(.4,0,.2,1)); dead CSS .hero-slide 800ms | Tailwind classes; styles.css:117 | auto-advance 6000ms, pause on hover |
| Hero pager | duration-300; 10px to 30px width; #F6B401 vs white/50 | app.js:117-125 | dead CSS .hero-dot.active is 32px |
| Marquee | 25s linear infinite (announcement); 35s (partners, unused class) | styles.css:42-70 | hover pauses; no reduced-motion |
| Speaker step | 450ms cubic-bezier(0.16,1,0.3,1) | app.js:175 | never runs (JS exception) |
| Image hover zoom | duration-500, scale 1.05 | Tailwind | all cards |
| Accordion | duration-500 ease-in-out on max-height and opacity; header 300ms | index.html:99 | no toggle JS |
| Buttons | transition-colors 200ms ease-in-out | Tailwind |  |
| Directory card lift | 200ms cubic-bezier(0.16,1,0.3,1) transform; box-shadow .2s; border-color .2s; translateY(-3px) | exhibitors.html:58-65 |  |
| Skeleton / spinner | animate-pulse (2s cubic-bezier(.4,0,.6,1)); animate-spin; shimmer keyframes (background-position +-200%) | Tailwind; index.html:100 | static leftovers |
| Reduced motion | Only `motion-reduce:animate-[spin_1.5s_linear_infinite]` | styles.css:148 | Marquee, auto-advance, pulse ignore the preference |

### Breakpoints and fluid root

| Item | Value | Evidence |
|---|---|---|
| Tailwind breakpoints | sm 640, md 768, lg 1024, xl 1280, 2xl 1536 (defaults) | Class use in index.html: md x1036, lg x68, xl x42, 2xl x25 = effectively a two-tier mobile/desktop split at 768 |
| Fluid root font-size | <768px 16px; 768-1440 clamp(13.714px, .34vw + 11.1px, 16px); 1440-1680 16px; 1680-2400 clamp(16px, .317vw + 10.67px, 18.286px); >=2400 18.286px | styles.css:148 `html{font-size:var(--fluid-font-size)}` |
| Footer micro-breakpoint | 1280-1440px newsletter container forced 100% wide | styles.css:148 |
| Density | Light page spacious editorial; dark page compact (12px base, 10-11px chips) | Measured |

### Iconography and imagery

Light page: lucide icons as inline SVG (instagram x9, youtube x2, megaphone x2, play x1) and two 14px PNG menu glyphs; text arrows `←` `→` for carousels. Dark page: Heroicons-v1-style outline SVG paths (search, download, grid, list, map, external-link, x, face). Images: 143 hotlinked WordPress uploads with `loading=lazy decoding=async`, fixed aspect ratios, `object-cover`; floor plans are 1024px PNG photographs.

## Theming mechanism

- **There is no runtime theme system.** Colours are Tailwind arbitrary-value utilities baked into markup (`bg-[#A6362C]`, `text-[#1E1E1E]`) on the home page, and Tailwind Play CDN config plus arbitrary hex on the directory page.
- **CSS custom properties:** five brand vars in `styles.css:22-27` (`--color-rust`, `--color-charcoal`, `--color-neutral-dark`, `--color-gold`, `--color-subtle-gray`) are declared but never consumed by `var()`; `--fluid-font-size` is the only variable that is actually used (it drives `html{font-size}`); `--font-uncut` (`"uncutSans", "uncutSans Fallback"`) is declared on a hashed next/font class and not used.
- **shadcn-style HSL variables** (`--background`, `--foreground`, `--primary`, ... `--radius`) with a `.dark` class override exist in the compiled stylesheet (styles.css:148) but nothing sets `.dark`, and `body` classes `bg-white text-[#1E1E1E]` override them.
- **Dark mode:** none as a mode. The directory page is simply dark by construction; there is no `prefers-color-scheme`, `data-theme` or `next-themes`.
- **Overrides:** state styles are applied via `!important` classes (`.is-visible`, `.is-open`, `.is-active`) and inline `style=` mutation from JS (hero slide opacity, pager width and colour), which fights the stylesheet.
- **Foundry implication:** one token source (semantic roles, light + dark values) compiled to CSS variables and a Tailwind theme, with two themes ("editorial light" and "console dark") built from the same roles.

## Component inventory

| Component | Path | Props / variants | States | Accessibility | Dependencies | Generality 1-5 |
|---|---|---|---|---|---|---|
| Announcement marquee bar | index.html:60; styles.css:42-56 | tone rust; duplicated track; 25s | hover pause; link hover underline | copy aria-hidden; no reduced motion or pause control | CSS keyframes | 3 |
| Sticky nav | index.html:81; app.js:18-32; styles.css:83-95 | hidden/visible at scrollY>120 | opacity 0 to 1; frosted | logo aria-label; pointer-events none while hidden | vanilla JS | 4 |
| Menu drawer | index.html:82; app.js:37-85 | closed/open; slot for nav | is-open; inert when closed; spinner placeholder | role=dialog aria-modal; Esc + backdrop close; NO focus trap/return; opener aria-expanded not synced | vanilla JS | 4 |
| Hero slider + pager | index.html:84; app.js:90-154 | 3 slides (image, video thumb, link); 6s | auto, hover pause, dot click | dots aria-label 'Go to slide N'; 4px-tall hit area; no reduced motion | vanilla JS | 4 |
| Display heading block | index.html:84 | H1 three line-break variants | static | single H1; uppercase via inline style | Tailwind | 3 |
| Primary CTA button | index.html:84-99 (x15) | charcoal / YouTube red / submit; 14-16px | hover, active, disabled .6 | no focus-visible ring | Tailwind | 4 |
| Media card with kicker | index.html:84,90-99 | ratio variants x6; kicker tone x3; clamp 1/2 | image zoom on hover | single anchor; alt on content images, alt='' on gallery | Tailwind | 5 |
| Speaker card | index.html:84 | portrait 300/326 to 345/375 | static | alt = name | Tailwind | 4 |
| Step carousel (3-up) + counter | index.html:84; app.js:159-225 | n/10 counter; arrows; swipe on mobile | disabled arrow .3 opacity; BROKEN (exception) | arrows text-only, no aria-label | vanilla JS | 4 |
| Peek scroller | index.html:84,90-92; styles.css:74-80 | calc(100%-80px) cards; hidden scrollbar | native scroll | no snap; scrollbar hidden | CSS | 4 |
| Partner tier accordion | index.html:99 | 9 tiers; open = white panel | expanded/collapsed (dead) | aria-expanded, aria-controls, role=region (state never changes) | CSS | 4 |
| Logo wall | index.html:99 | h18/w85 md h100/w200; gap 110px | hover opacity .8 | alt on logos | Tailwind | 3 |
| Video lightbox | index.html:133; app.js:230-294 | 16:9, close button, Esc, backdrop | is-active (never initialises) | role=dialog without aria-modal/label; no focus management | YouTube iframe | 4 |
| Newsletter form | index.html:122; app.js:299-317 | inline email + submit | success 'SUBSCRIBED' (not wired) | no label (placeholder only); autocomplete=email; empty status div, no aria-live | vanilla JS | 4 |
| Skeleton / spinner / shimmer | index.html:84,92,99,100,105 | pulse blocks; 40px spinner; shimmer overlay | loading (never resolves) | no aria-busy | Tailwind | 3 |
| Instagram reel frame + arrows | index.html:105 | 7 frames x 740px; counter 1-1/7 | overlay never removed | arrows have aria-labels | Instagram embeds | 2 |
| Collage tile | index.html:105 | 6 absolute tiles + mobile grid | image zoom | alt='' | Tailwind | 2 |
| Footer link column | index.html:123 | 4 columns; icon links | hover | none specific | lucide | 4 |
| Dark app header | exhibitors.html:69-111 | strip + sticky header; actions | hover transitions | brand link; no landmarks beyond <header> | Tailwind CDN | 3 |
| Stat counter strip | exhibitors.html:130-148 | 4 cells, mono numerals | live 'Showing' count | no aria-live | Tailwind CDN | 4 |
| Search input with clear + kbd hint | exhibitors.html:160-181; :594-606 | icon, clear, '/' hint | focus ring rust; clear toggles | no label, type=text not search | Tailwind CDN | 5 |
| Category select | exhibitors.html:183-195 | native select, 10 options | focus border rust | native semantics; no label | Tailwind CDN | 3 |
| Segmented view toggle | exhibitors.html:196-218 | 3 icon+label buttons | active rust | title only; no aria-pressed | Tailwind CDN | 4 |
| Pill tabs with counts | exhibitors.html:222-239 | hall x5; role chips x3 | active white / inactive grey | no tablist/aria-selected | Tailwind CDN | 5 |
| Status badge pills | exhibitors.html:368-396 | hall x4 colours; role x5 colours | static | colour-only meaning plus text | Tailwind CDN | 5 |
| Directory listing card | exhibitors.html:427-499 | chips, avatar, description, CTA | hover lift + border | external links rel noopener | Tailwind CDN | 4 |
| Dark data table | exhibitors.html:258-277,501-545 | 6 columns; badge cells | row hover | th scope not set; no caption | Tailwind CDN | 5 |
| Empty state | exhibitors.html:308-321 | icon, title, body, reset | shown on 0 results | no role=status | Tailwind CDN | 5 |
| Floor-plan viewer | exhibitors.html:279-306 | 4 hall tabs; image; full-size link | active tab rust | img alt 'Hall A Floor Plan' | Tailwind CDN | 3 |
| CSV export button | exhibitors.html:100,565-592 | secondary button + download | alert on empty | title attribute only | none | 4 |

Primitives that do not exist: dialog (beyond the video modal), tooltip, toast, tabs semantics, command palette, form wizard, calendar, kanban, chart wrappers, avatar images, breadcrumbs, pagination. No Radix, cva or framer-motion is used.

## Layouts and page templates

**Pages in the repo:** `/` (index.html) and `/exhibitors` (exhibitors.html, served through the vercel.json rewrite). Auth, onboarding, dashboards, settings, billing and admin screens do not exist.

**App shell (light).** 30px fixed announcement ticker, then a frosted sticky nav (logo left, `MENU` + icon right) that appears after 120px scroll, plus a full-width slide-down drawer. The intended hero-top nav (large 255x145 logo + MENU, `#dd-hero-top-nav`) is covered by the hero, so first paint shows only the ticker over the hero image (screenshot 01 shows the nav after scrolling 900px).

**Home composition, in order:** ticker; hero slider (100vh, 3 slides); giant `DESIGN DEMOCRACY 2026` + 3-part stat row; 10-speaker carousel; DD Talks rail (1 featured + peek scroller; desktop 55/45 split); Special Exhibitions (773px split hero with two overlay links; mobile 642px); DD Focus (45% image + 3-up carousel with counter n/6); Magazine two-up (aspect 682/681) + "Fresh Perspectives" row; rust Partners accordion; Newsroom (3 press cards + 35% portrait); Instagram reels (7); Throwback collage; footer banner (1512x540); newsletter band; four link columns; legal strip; hidden video modal.

**Directory template.** Rust info strip; sticky header; hero (eyebrow pill, 36px H1, paragraph, stat strip); sticky filter console (search, category select, view toggle, hall tabs, role chips); content area switching between a 1/2/3-column card grid, a data table and a floor-plan viewer; empty state; footer. Full-height flex column so the footer pins to the bottom.

**Marketing sections present:** hero, speaker grid, partner tiers (the pricing/FAQ-like accordion), press mentions (testimonials analogue), newsletter, footer. No pricing table, FAQ, testimonial quotes or CTA band.

**Error, empty, loading:** directory empty state only. No 404 page: vercel.json maps `/designdemocracy/(.*)` to `/`. Loading states are stuck placeholders (see Inconsistencies).

## UX patterns

- **Search and filter:** instant client-side filtering (hall, category, role, free text across brand/stall/category/description/hall) with a live 'Showing' counter; `/` focuses search, `Esc` blurs, reset button restores tabs and select. Filters are not URL-synced and not persisted.
- **View switching:** three views of the same dataset (cards, table, floor plans) via a segmented control; floor plans ignore filters.
- **Forms and validation:** only the newsletter form: empty email triggers a blocking `alert('Please enter a valid email address.')`; success mutates the button label to `SUBSCRIBED plus a check-mark glyph` and disables the field. No inline error text, no `aria-live`, no real submission.
- **Optimistic updates, toasts, destructive confirmation, undo:** none. The only confirmation-style dialog is `alert()` (empty CSV export).
- **Skeletons:** `animate-pulse bg-gray-100` boxes and a shimmer overlay exist but are never replaced.
- **Keyboard:** `/` focus search, `Esc` closes drawer, video modal and search focus; no arrow-key tabs, no focus trap, no skip link, no `:focus-visible` styles (inputs use `outline-none` with a transparent 2px outline; the search field adds a rust border and 1px ring).
- **Mobile:** peek scrollers (cards at `calc(100% - 80px)`), swipe handler on the speaker scroller (40px threshold), horizontal-scroll tab strip, icon-only view toggle below md, full-screen drawer; no bottom nav. Touch-target issues: 4px-tall hero pager buttons, 11px-wide arrow buttons, 10-11px chips.
- **Accessibility measures present:** `lang=en`, one H1, aria-labels on menu/slide/reel controls, `inert` + `aria-hidden` on the closed drawer, `aria-expanded/aria-controls/role=region` markup on the accordion, `alt` on content images, `rel="noopener noreferrer"` on 29 of 65 `target=_blank` links. Missing: labels for search and email inputs, focus management for drawer and modal, reduced-motion handling for marquee/auto-advance, tab semantics, `aria-live` for result counts, AA contrast for muted text.
- **Performance:** 143 of 154 images lazy with `decoding=async`; fonts self-hosted with `font-display: swap` and metric-matched fallbacks; fonts cached immutable for a year; but the directory page loads the Tailwind Play CDN script (render-blocking, console warning), inlines a 63KB dataset, requests `/designdemocracy/assets/fonts/...` first (404, then falls back to `./assets/...`), the home page also loads Google Fonts Roboto in addition to self-hosted Roboto, no `preload` for the display face, no `fetchpriority` for the hero image, and `h-screen` hero uses 100vh.

## Content and copy

- **Tone:** curatorial and aspirational on the home page ("Step inside Design Democracy. Discover installations, exhibits, and creative expressions that bring together architects, designers, brands, and design enthusiasts"); operational and slightly technical on the directory ("Verified On-Ground Layout Database", "Headline Anchors Only", "Official Floor Plan Master Directory"). Third person, present tense, no exclamation marks anywhere in the visible text.
- **Tagline:** "Design for the People. Powered by the Community." Footer sign-off: "CELEBRATING THE FUTURE OF ARCHITECTURE AND DESIGN."
- **CTA grammar:** uppercase verb phrases naming the destination: VIEW EVENT SCHEDULE, VIEW ALL TALKS, MORE IN FOCUS, VIEW ALL SPECIAL EXHIBITIONS, READ ALL ARTICLES, EXPLORE FEATURES, SUBSCRIBE ON YOUTUBE, VIEW GALLERY, SUBMIT. Directory: Title Case ("Visit Website", "Export CSV", "Back to Main Site", "Reset All Filters").
- **Kickers and meta:** kicker = series in caps (DD TALKS, DD FOCUS, SPECIAL EXHIBITIONS) or category (Interiors, Architecture); meta line = `YEAR, SERIES` ("2025, DD Talks"); byline = author name.
- **Terminology:** DD (Design Democracy), DD Talks, DD Focus, Special Exhibitions, Allied Activities, Partners, Title / Platinum / Gold / Silver / Associate / Launch Party / Satellite Party / VIP Lounge sponsors, Halls A-D, Stall, Pavilion, Anchors / Headline Anchors, Exhibitors.
- **Numbers and dates:** metrics `15K+ Visitors`, `204+ Exhibitors →`, `(47)` counts in mono; event date `September 18-19-20, 2026` (ticker, hyphens) vs `Sept 18-20, 2026` (directory strip); venue `Hitex Exhibition Centre, Hyderabad` vs `HITEX`; stall IDs `A9`, `A5A`, `IA-1`, plus free-text positions (`Between A37 & A20`, `Top Right`, `Below Platinum`). No currency anywhere.
- **Banned words:** none documented; observed absence of exclamation marks and emoji in the UI (emoji only in `data/exhibitors_master_directory.md` section titles).
- **Content quality issues:** 119 of 204 exhibitor descriptions are one of four generic sentences ("Fine art pieces, sculptural accents...", "Architectural stone, cladding, sust...", "Bespoke architectural furniture, structural...", "Designer home furnishings, lighting..."); 66 exhibitor links are generic instagram.com URLs; tier label "Mot Sponsor"; alt "SUNROOOF".

## Localisation

- **Languages and scripts:** English only (`<html lang="en">`), Latin script. No Hindi, Telugu or Urdu despite a Hyderabad audience, no `hreflang`, no `dir` handling.
- **Mechanism:** none. Strings are literal in HTML and JS template literals; numbers and dates are literal strings (`September 18-19-20, 2026`); no `Intl` usage.
- **Fonts and scripts:** Uncut Sans and Roboto Latin subsets only; the compiled Roboto `unicode-range` rules for Cyrillic/Greek/Vietnamese point at the Uncut Sans file (wrong font for those ranges). No Indic font stack.
- **Formats:** Indian event context, no currency; times not shown.
- **Foundry implication:** add a message catalogue + `Intl` formatters (en-IN default), script-aware font stacks (Devanagari, Telugu) and logical CSS properties.

## Inconsistencies

1. **Init chain aborted by a bad selector.** `app.js:162-163` uses `button:contains(...)` (jQuery-only). `querySelector` throws a DOMException, so `initSpeakersCarousel` fails and `initVideoModal` and `initNewsletterForm` never run. Probed: play button does nothing, SUBMIT does a native GET submit, speaker arrows do nothing.
2. **Menu has no content.** `#dd-menu-drawer` holds only a 'Loading menu...' spinner and the logo link (1 link). The README advertises a 'full-screen slide-down menu drawer'.
3. **Hero navigation invisible.** `#dd-hero-top-nav` (logo + MENU) is covered by the hero image; `elementFromPoint` on both returns the Banner img. Only the 30px ticker is visible until scroll > 120px.
4. **Dead stylesheet rules:** `.hero-slide`, `.hero-dot`, `.partners-track` (0 uses); `#dd-sticky-nav` and `#dd-menu-drawer` transitions overridden by inline styles; `duration-250` is used in markup but not generated; `base.css` (85KB) is not linked by either page; five `--color-*` variables unused; shadcn `:root/.dark` unused; ddCharcoal/ddDark/ddSurface/ddStone/ddBorder defined once and never used.
5. **Font declarations contradict each other:** 46 Roboto faces (40 point at Uncut Sans), a second `Uncut Sans` face with a 404 URL `/fonts/uncut-sans/UncutSans-Variable.woff2`, Google Fonts Roboto plus self-hosted Roboto, `.font-uncut{color:#f6b401!important}` (a font utility that forces gold). The first `Uncut Sans` face still wins (CDP: h1 uses 'Uncut Sans Variable'; `document.fonts` shows the second face in error).
6. **Two token systems and two heading fonts stacks:** home page `font-family:"Uncut Sans", Roboto, sans-serif` set inline on ~500 nodes vs directory `font-uncut` class + Tailwind `fontFamily.display: ['Uncut Sans','Inter','sans-serif']`; home sans = Roboto, directory sans = `['Roboto','sans-serif']`; neither shares tokens.
7. **Interactive affordances without behaviour:** partner accordion (aria-expanded never changes), speaker and DD Focus carousels, Instagram reel carousel with a never-removed 'Loading Instagram...' overlay (7 frames), 3 skeleton blocks that never resolve (320px, 600px, 250px).
8. **Dead and broken links:** 33 unique internal hrefs, only `/exhibitors` resolves in this repo; 6 `/_next/static/media/...` images 404; 143 images depend on a third-party host; vercel.json rewrites `/designdemocracy/assets/(.*)` to `/assets/` (no `$1`), breaking the directory's initial 'View Full High-Res' link and the first font src; SearchAction JSON-LD points to a non-existent `/search`.
9. **Directory data and copy drift:** tab counts 47/46/45/66 vs data 48/47/47/62; 'All Categories (10+)' vs 70 categories; 88 of 204 records unreachable by any category option; '100% Live Brand Links' vs 66 instagram.com and 6 designdemocracy.in links (README claims 187 verified URLs); 119 generic descriptions.
10. **Hard-coded sticky offset:** controls `top-[61px]` vs measured header height 79.5px (18.5px overlap).
11. **Colour accessibility:** #9F9E9E on white 2.67:1; #E76181 on white 3.27:1 at 10-12px; gold on white 1.83:1; gray-500 on #121212 3.88:1; rust text on #121212 2.84:1; white on #E90F13 4.62:1 (passes only for large/bold).
12. **Accessibility gaps:** no labels on search/email inputs; no focus ring styles; no focus trap or restoration; drawer opener `aria-expanded` not updated; arrow buttons are bare glyphs; marquee/auto-advance ignore reduced motion; tabs lack roles; counts lack `aria-live`; 4px-tall pager targets; 19 images with empty alt (informative gallery tiles).
13. **Security and robustness (directory JS):** `innerHTML` with unescaped dataset strings; operator-precedence bug in `getRoleBadge`; CSV built with `encodeURI` data URI (breaks on `#`) and no formula-injection guard; `/` shortcut hijacks the key even from a focused select.
14. **Duplicated DOM:** mobile and desktop copies of speakers, section headers, footer columns and the Special Exhibitions hero double the markup (index.html is 214KB).
15. **Naming and copy slips:** 'Mot Sponsor', 'SUNROOOF', two date formats, 'Hitex' vs 'HITEX', footer link 'Home Clone'; empty legal paragraphs in the footer.
16. **Responsive units:** fluid rem root but most sizes are px arbitrary values, so only part of the UI scales.

## Module inventory

| id | category | paths | reuse | maturity | coupling | effort |
|---|---|---|---|---|---|---|
| dd-brand-colour-tokens | design-tokens-theme | styles.css:22-27; exhibitors.html:12-30; index.html (arbitrary Tailwind hex classes); assets/images/sticky-logo.svg | 3 | 2 | medium | S |
| dd-type-scale-uncut-roboto | design-tokens-theme | index.html:84-99 (h1.home-intro-heading, h2, h3, kicker divs); styles.css:6-20,37-39,148; exhibitors.html:33-50 | 4 | 3 | low | S |
| fluid-root-font-scaling | design-tokens-theme | styles.css:148 (html{font-size:var(--fluid-font-size)} and 4 media blocks) | 3 | 3 | low | S |
| dd-dark-directory-theme | design-tokens-theme | exhibitors.html:12-30,50-65,67-111; exhibitors.html:441-499 | 4 | 3 | medium | S |
| shadcn-hsl-theme-vars-unused | design-tokens-theme | styles.css:148 (:root and .dark blocks) | 3 | 1 | low | S |
| motion-easing-tokens | design-tokens-theme | styles.css:42-70,83-114; app.js:175; exhibitors.html:58-65 | 3 | 2 | low | S |
| font-face-variable-fallback-kit | design-tokens-theme | styles.css:6-20,146-147; assets/fonts/UncutSans_Variable.woff2; assets/fonts/Roboto_Fallback.woff2; vercel.json:20-28; base.css (dead copy) | 4 | 2 | low | S |
| announcement-marquee-bar | app-shell-desktop-mobile | index.html:60 (#dd-announcement-bar); styles.css:42-56 (.dd-marquee-track, marqueeScroll) | 3 | 3 | low | S |
| scroll-reveal-sticky-nav | app-shell-desktop-mobile | index.html:81 (#dd-sticky-nav); app.js:18-32; styles.css:83-95 | 4 | 3 | low | S |
| fullscreen-menu-drawer | app-shell-desktop-mobile | index.html:82 (#dd-menu-drawer); app.js:37-85; styles.css:98-109 | 4 | 2 | low | M |
| sticky-app-header-dark | app-shell-desktop-mobile | exhibitors.html:69-111 | 3 | 3 | medium | S |
| site-footer-columns-newsletter | layout-page-template | index.html:121-125 (banner, newsletter, link columns, legal); styles.css:148 (.footer-newsletter-form-container) | 4 | 3 | medium | M |
| uppercase-cta-button | ui-component | index.html:84-99 (a.inline-flex.bg-[#1E1E1E] x15); styles.css:148 (hover/active utilities) | 4 | 3 | low | S |
| media-card-kicker | ui-component | index.html:84,90-99 (DD Talks, Special Exhibitions, DD Focus, Magazine, Newsroom sections; the file is minified into about 140 very long lines) | 5 | 4 | low | M |
| speaker-person-card | ui-component | index.html:84 (10 speakers, mobile list + desktop 3-up track) | 4 | 3 | low | S |
| hero-crossfade-slider | ui-component | index.html:84 (#home-banner); app.js:90-154 | 4 | 3 | low | M |
| step-carousel-counter | ui-component | index.html:84 (speakers), index.html:92 (DD Focus); app.js:159-225 | 4 | 1 | low | M |
| peek-scroller-mobile | ui-component | index.html:84,90-92 (div.hide-scrollbar.flex.overflow-x-auto, about 8 instances); styles.css:74-80 | 4 | 3 | low | S |
| partner-tier-accordion | ui-component | index.html:99 (#partner-header-*, #partner-content-*) | 4 | 2 | medium | M |
| video-lightbox-modal | ui-component | index.html:133 (#dd-video-modal); app.js:230-294; styles.css:111-114 | 4 | 2 | low | S |
| skeleton-shimmer-placeholders | ui-component | index.html:84,92,99 (animate-pulse bg-gray-100 blocks); index.html:100-105 (<style> @keyframes shimmer, shimmer overlays); styles.css:148 | 3 | 1 | low | S |
| social-embed-reel-carousel | ui-component | index.html:105 (Follow Design Democracy section, 7 iframes) | 2 | 1 | medium | M |
| pill-tabs-with-counts | ui-component | exhibitors.html:222-239 (.hall-tab, .role-filter); exhibitors.html:653-684 | 5 | 3 | low | S |
| segmented-view-toggle | ui-component | exhibitors.html:196-218 (#btnViewCards, #btnViewTable, #btnViewMaps); exhibitors.html:687-715 | 4 | 3 | low | S |
| status-badge-pills | ui-component | exhibitors.html:368-396 (getHallBadgeClass, getRoleBadge) | 5 | 3 | medium | S |
| stat-counter-strip | ui-component | exhibitors.html:130-148 (#statTotalExhibitors, #statHallsCount, #statSponsorsCount, #statFilteredCount) | 5 | 3 | low | S |
| empty-state-block | ui-component | exhibitors.html:308-321 (#noResultsState) | 5 | 3 | low | S |
| directory-listing-card | ui-component | exhibitors.html:427-499 (renderCards); exhibitors.html:58-65 (.card-transition) | 4 | 3 | medium | M |
| dark-data-table | ui-component | exhibitors.html:258-277; exhibitors.html:501-545 (renderTable) | 5 | 2 | medium | M |
| collage-gallery-grid | layout-page-template | index.html:105 (Throwback to DD 2025) | 2 | 2 | high | M |
| directory-search-filter-console | search-filtering | exhibitors.html:153-249; exhibitors.html:398-425 (getFilteredData); exhibitors.html:594-670 | 5 | 3 | medium | M |
| newsletter-signup-form | forms-validation | index.html:122 (form in 'STAY UPDATED'); app.js:299-317 | 4 | 1 | low | S |
| csv-export-action | documents-pdf-export | exhibitors.html:565-592 (exportToCSV); exhibitors.html:100 (#btnExportCSV) | 4 | 2 | low | S |
| display-hero-intro-block | layout-page-template | index.html:84 (h1.home-intro-heading after #home-banner); styles.css:148 (.home-intro-heading) | 4 | 3 | medium | S |
| editorial-section-header | layout-page-template | index.html:84-105 (every section opener) | 4 | 3 | low | S |
| directory-page-template | layout-page-template | exhibitors.html | 4 | 2 | medium | M |
| festival-home-page-template | layout-page-template | index.html; app.js; styles.css | 3 | 2 | high | L |
| floor-plan-viewer | domain-vertical | exhibitors.html:279-306; exhibitors.html:347-352 (mapDetails); exhibitors.html:718-733; assets/images/floorplans/*.png | 3 | 2 | medium | M |
| seo-meta-jsonld-head | content-seo-marketing | index.html:1-58 | 4 | 3 | low | S |
| cta-kicker-copy-conventions | content-seo-marketing | index.html (visible copy); exhibitors.html (visible copy); data/exhibitors_master_directory.md | 2 | 2 | medium | S |

## Module notes

Scoring: reuse = usefulness in a different app; maturity = how battle-tested (nothing here has tests or documented lessons, so the ceiling is 4 and only the heavily repeated MediaCard pattern, which mirrors a live production site, reaches it); coupling = entanglement with festival/directory domain; effort S/M/L to extract and generalise.

**Suggested extraction order for Foundry (highest leverage first):** (1) semantic token layer + fluid root + motion tokens (generalise `dd-brand-colour-tokens`, `fluid-root-font-scaling`, `motion-easing-tokens`, `dd-dark-directory-theme`); (2) `directory-search-filter-console` + `pill-tabs-with-counts` + `status-badge-pills` + `dark-data-table` + `empty-state-block` + `stat-counter-strip` (the strongest app-agnostic set); (3) `media-card-kicker`, `uppercase-cta-button`, `editorial-section-header`; (4) shell: `scroll-reveal-sticky-nav`, `fullscreen-menu-drawer` (fix focus), `announcement-marquee-bar`; (5) carousels/accordion/modal, rebuilt correctly; (6) copy and SEO head helpers.

**Do not carry over:** the Design Democracy logo, partner logos, speaker photos, exhibitor dataset, floor plans, copy and the hotlinked WordPress images (client brand and third-party IP); the `button:contains` text-matching hooks; the inline-style transition pattern; the duplicated mobile/desktop DOM.

### dd-brand-colour-tokens: Brand colour token set (rust / charcoal / gold / grey + category kickers)

- **Category / scores:** design-tokens-theme; reuse 3, maturity 2, coupling medium, effort S
- **Paths:** `styles.css:22-27`; `exhibitors.html:12-30`; `index.html (arbitrary Tailwind hex classes)`; `assets/images/sticky-logo.svg`
- **What it is:** Five named CSS custom properties (--color-rust #A6362C, --color-charcoal #1E1E1E, --color-neutral-dark #2C2C2C, --color-gold #F6B401, --color-subtle-gray #9F9E9E) plus a Tailwind Play CDN colour extension (ddRed, ddRedHover #8c2c23, ddGold, ddDark, ddSurface, ddCharcoal, ddStone, ddBorder). The five CSS props are declared but never referenced by var(); the real UI uses about 20 hard-coded hex values (#3A3A3B, #E76181 kicker pink, #027980 teal, #E90F13 YouTube red, #FFFEFA warm white, #666E7A). Foundry value is the role structure: one brand primary, one ink, one muted, one accent, per-category kicker colours.
- **Interface:** CSS custom properties --color-*; Tailwind theme.extend.colors on the directory page
- **Evidence and defects:** Counted from index.html class tallies: text-[#1E1E1E] x219, text-[#E76181] x32, text-[#3A3A3B] x24, text-[#9F9E9E] x21, text-[#A6362C] x18. Contrast measured: #9F9E9E on white 2.67:1 (fails AA), #E76181 on white 3.27:1 (fails AA for 10-12px kickers), #F6B401 on white 1.83:1 (only usable on dark or rust).
- **External:** Tailwind CSS
- **To parameterize:** Replace brand hexes with a semantic token map (background, surface, text, muted, border, primary, accent, success, warning, danger, info) and generate both CSS vars and Tailwind theme from one source; fix muted and kicker colours to pass AA.

### dd-type-scale-uncut-roboto: Two-family type scale (uppercase grotesk display + Roboto body) with mobile to desktop ramps

- **Category / scores:** design-tokens-theme; reuse 4, maturity 3, coupling low, effort S
- **Paths:** `index.html:84-99 (h1.home-intro-heading, h2, h3, kicker divs)`; `styles.css:6-20,37-39,148`; `exhibitors.html:33-50`
- **What it is:** Display headings: Uncut Sans 700 uppercase. H1 3.25rem/60px, md 6.25rem/100px (+0.03em tracking, word-spacing .4em), lg 9.6875rem/150px (155px/150px measured at 1440). Section H2 XL: 2.1875rem/35px tracking -0.03em then md 5rem/5rem tracking 0. Section H2 L: 1.5625rem/25px then md 3.125rem/3.125rem. Card title: Roboto 700 0.9375rem/1.1875rem then md 1.0625rem/1.3125rem. Body same sizes at 400. Kicker: Uncut Sans 600 uppercase 0.625rem/1 then md 0.75rem. Button: Roboto 700 uppercase 14px/1 then md 16px, tracking 0.02em. Footer link 0.875rem/20.8px tracking -0.16px. Directory page uses Tailwind text-[10px]/[11px]/xs/sm with Uncut Sans 700 for card titles and SFMono for stall IDs.
- **Interface:** Tailwind arbitrary classes text-[..] leading-[..] tracking-[..]; inline style font-family on every text node
- **Evidence and defects:** Measured in headless Chromium: h1 155px/150px weight 700; kicker 12px/12px weight 600 uppercase; button 16px/16px tracking 0.32px; partner tier button 22px/30px weight 700 uppercase. Class tally: md:text-[1.0625rem] x186, text-[0.9375rem] x183, text-[0.625rem] x54.
- **External:** Uncut Sans Variable (woff2, licence not verified in repo), Roboto
- **To parameterize:** Move sizes to named tokens (display-xl, display-l, title, body, kicker, button, caption) in rem only, set family per token instead of inline style=font-family on about 500 nodes.

### fluid-root-font-scaling: Fluid root font-size via --fluid-font-size (rem scales with viewport)

- **Category / scores:** design-tokens-theme; reuse 3, maturity 3, coupling low, effort S
- **Paths:** `styles.css:148 (html{font-size:var(--fluid-font-size)} and 4 media blocks)`
- **What it is:** html font-size = var(--fluid-font-size): 16px below 768px; clamp(13.714px, .34vw + 11.1px, 16px) from 768 to 1440; 16px at 1440-1680; clamp(16px, .317vw + 10.67px, 18.286px) at 1680-2400; 18.286px from 2400. Every rem value in the UI scales with it; px values do not.
- **Interface:** CSS custom property --fluid-font-size
- **Evidence and defects:** Present in the compiled stylesheet; computed html font-size verified 16px at 1440. Mixed rem and px arbitrary values mean only part of the layout scales.
- **To parameterize:** Pick one unit (rem) for all sizes so the fluid root is coherent; expose min/max/viewport anchors as tokens.

### dd-dark-directory-theme: Dark data-UI surface ramp and accent usage (directory page)

- **Category / scores:** design-tokens-theme; reuse 4, maturity 3, coupling medium, effort S
- **Paths:** `exhibitors.html:12-30,50-65,67-111`; `exhibitors.html:441-499`
- **What it is:** A near-black ramp used as arbitrary Tailwind hex: canvas #121212, footer/scrollbar track #141414, header and controls #171717, table #181818, card #191919, hero gradient #1A1A1A to #121212, chips #262626, hover #1E1E1E/#252525/#2A2A2A, borders #242424/#262626/#2B2B2B/#2E2E2E/#333/#3A3A3A/#444. Text #E0E0E0 body, white headings, gray-400 (#9CA3AF) secondary, gray-500 meta. Rust #A6362C = primary action and active state; gold #F6B401 = emphasis numerals, icons and links; custom 8px scrollbar (thumb #333, hover rust). Semantic badge hues use Tailwind 900/30 background + 300 text + 800/50 border.
- **Interface:** Tailwind tokens ddRed ddRedHover ddGold ddDark ddSurface ddCharcoal ddStone ddBorder (the last five are defined but never used)
- **Evidence and defects:** Rendered and screenshotted at 1440 and 390 widths. Contrast: #E0E0E0 on #121212 14.19:1, #9CA3AF on #121212 7.38:1, gray-500 on #121212 3.88:1 (fails AA), rust text #A6362C on #121212 2.84:1 (fails AA: used for the 204 Showing counter and the Verified pill).
- **External:** Tailwind Play CDN (cdn.tailwindcss.com, unpinned)
- **To parameterize:** Collapse the about 14 greys into 6 surface and 4 border tokens; make this the dark theme of the same token set as the light page rather than a separate palette.

### shadcn-hsl-theme-vars-unused: shadcn-style HSL variable theme with .dark variant (present, not wired)

- **Category / scores:** design-tokens-theme; reuse 3, maturity 1, coupling low, effort S
- **Paths:** `styles.css:148 (:root and .dark blocks)`
- **What it is:** Default shadcn slate tokens as HSL triplets: --background 0 0% 100%, --foreground 222.2 84% 4.9%, --primary 222.2 47.4% 11.2%, --secondary/--muted/--accent 210 40% 96.1%, --muted-foreground 215.4 16.3% 46.9%, --destructive 0 84.2% 60.2%, --border/--input 214.3 31.8% 91.4%, --ring 222.2 84% 4.9%, --radius .5rem; .dark overrides background/foreground to 222.2 84% 4.9% / 210 40% 98%. body{background:hsl(var(--background));color:hsl(var(--foreground))} is emitted but overridden by body.bg-white.text-[#1E1E1E]. Nothing toggles .dark.
- **Interface:** CSS vars --background --foreground --card --popover --primary --secondary --muted --accent --destructive --border --input --ring --radius
- **Evidence and defects:** Leftover from the scraped Next.js/shadcn build. No script or markup adds class dark; no prefers-color-scheme query exists.
- **External:** Tailwind CSS, shadcn/ui token convention
- **To parameterize:** Reuse only as the structural convention (HSL triplets consumed as hsl(var(--x))); wire a data-theme or class switch plus prefers-color-scheme.

### motion-easing-tokens: Motion tokens: expo-out easing, durations, marquee speeds

- **Category / scores:** design-tokens-theme; reuse 3, maturity 2, coupling low, effort S
- **Paths:** `styles.css:42-70,83-114`; `app.js:175`; `exhibitors.html:58-65`
- **What it is:** Signature easing cubic-bezier(0.16, 1, 0.3, 1) (expo-out) for nav 280ms, drawer 380ms, carousel step 450ms and directory card lift 200ms; Material standard cubic-bezier(0.4, 0, 0.2, 1) for crossfades (hero 800ms in dead CSS, Tailwind duration-1000 in markup); duration scale 200/300/500/1000ms; marquee 25s and 35s linear infinite; hero auto-advance 6000ms; image hover scale 1.05 over 500ms. Reduced-motion only handled for the spinner.
- **Interface:** CSS custom properties recommended: --ease-out-expo, --dur-fast/base/slow
- **Evidence and defects:** Inline style attributes override the stylesheet: measured #dd-sticky-nav transition is 'opacity 0.25s ease-in-out' (the 280ms expo rule in styles.css:84 is dead) and #dd-menu-drawer is 'transform .4s ease-in-out, opacity .4s ease-in-out, visibility .4s steps(1)'.
- **To parameterize:** Define --ease-* and --dur-* tokens, apply once via classes (never inline), and add a global prefers-reduced-motion block that disables marquee, auto-advance and pulse.

### font-face-variable-fallback-kit: Self-hosted variable font + metric-matched fallback + immutable caching

- **Category / scores:** design-tokens-theme; reuse 4, maturity 2, coupling low, effort S
- **Paths:** `styles.css:6-20,146-147`; `assets/fonts/UncutSans_Variable.woff2`; `assets/fonts/Roboto_Fallback.woff2`; `vercel.json:20-28`; `base.css (dead copy)`
- **What it is:** Uncut Sans Variable declared font-weight 100 900 font-display swap from a 78KB woff2; Roboto Latin subset from a 37KB woff2; Roboto Fallback / uncutSans Fallback faces built on local(Arial) with ascent-override, descent-override, line-gap-override 0% and size-adjust 99.78% / 101.97% to avoid layout shift; /assets/fonts/* served Cache-Control public, max-age=31536000, immutable.
- **Interface:** @font-face, CSS var --font-uncut, class .uncut-sans
- **Evidence and defects:** CDP platform-font probe: h1 renders in 'Uncut Sans Variable' (UncutSans-Variable). Defects: of 46 Roboto @font-face rules (51 @font-face rules in total), 40 (every Cyrillic, Greek, Vietnamese and Latin-ext range) point at the Uncut Sans file and only 6 at Roboto_Fallback.woff2; a second 'Uncut Sans' face points to /fonts/uncut-sans/UncutSans-Variable.woff2 which 404s; Google Fonts Roboto link duplicates the self-hosted file; no preload.
- **External:** Uncut Sans (verify licence), Roboto (Apache-2.0)
- **To parameterize:** Generate @font-face + fallback metrics from a font manifest, add rel=preload for the display face, drop the duplicate declarations.

### announcement-marquee-bar: Fixed announcement ticker (CSS marquee with duplicated aria-hidden track)

- **Category / scores:** app-shell-desktop-mobile; reuse 3, maturity 3, coupling low, effort S
- **Paths:** `index.html:60 (#dd-announcement-bar)`; `styles.css:42-56 (.dd-marquee-track, marqueeScroll)`
- **What it is:** 30px fixed bar, rust background, white 12px/700 uppercase tracking 0.1em links separated by bullets; content duplicated (second copy aria-hidden) and translated -50% over 25s linear infinite for a seamless loop; hover pauses; a 30px spacer div pushes content down. Links open the ticketing page in a new tab.
- **Interface:** Markup contract: .dd-marquee-track > 2 identical groups; CSS var for duration recommended
- **Evidence and defects:** Renders and animates in Chromium (screenshots 01 and 05). No reduced-motion override and no pause control for keyboard users.
- **To parameterize:** Accept an array of messages + href, speed, tone (brand/ink); add reduced-motion and a visible pause button.

### scroll-reveal-sticky-nav: Frosted sticky nav that appears after 120px scroll

- **Category / scores:** app-shell-desktop-mobile; reuse 4, maturity 3, coupling low, effort S
- **Paths:** `index.html:81 (#dd-sticky-nav)`; `app.js:18-32`; `styles.css:83-95`
- **What it is:** Fixed bar at top:30px (under the announcement bar), starts opacity 0, translateY(-24px), pointer-events none; passive scroll listener adds .is-visible at scrollY>120, giving rgba(255,255,255,0.92) background, backdrop-filter blur(12px) and a 1px rgba(0,0,0,0.06) bottom border. Contains logo (5.826rem x 2.023rem) and MENU toggle.
- **Interface:** Hooks: #dd-sticky-nav, .is-visible; threshold constant 120
- **Evidence and defects:** Verified in Chromium: opacity 0 at load, visible after scroll. The CSS transition is overridden by an inline 'opacity 250ms ease-in-out', so transform and background snap. The hero-top nav (large logo + MENU, #dd-hero-top-nav, index.html:83) is painted under the hero image and cannot be seen or clicked (elementFromPoint returns the Banner img), so the page has no visible navigation before the first 120px of scroll.
- **To parameterize:** Expose threshold, offset (announcement height) and blur as props; use data-attributes for hooks; render hero nav above the hero with z-index.

### fullscreen-menu-drawer: Full-width slide-down menu drawer with Esc/backdrop close and inert toggling

- **Category / scores:** app-shell-desktop-mobile; reuse 4, maturity 2, coupling low, effort M
- **Paths:** `index.html:82 (#dd-menu-drawer)`; `app.js:37-85`; `styles.css:98-109`
- **What it is:** role=dialog aria-modal drawer, top:30px, max-height calc(100vh - 30px), white panel with large logo, MENU/close toggle and a content slot; open sets .is-open (translateY(0), opacity 1, visibility visible, shadow 0 20px 40px rgba(0,0,0,.15)), aria-hidden false, removes inert, locks body scroll; closes on Esc, on backdrop click and via close button.
- **Interface:** Hooks: #dd-menu-drawer, #menu-close-btn, button[aria-label='Open menu']
- **Evidence and defects:** Probed: the content slot is permanently a 'Loading menu...' spinner (w/h 40px, border-4 #2C2C2C, border-t-transparent, animate-spin) with zero navigation links, so the menu is empty. Inline 'visibility .4s steps(1)' keeps the drawer invisible for the whole 400ms slide-in (visible only at 450ms), focus stays on BODY after open, no focus trap or restore, opener aria-expanded is never updated.
- **To parameterize:** Generic Drawer({side, trapFocus, restoreFocus}) driven by data-attributes; links rendered from a nav config; use visibility with delayed close only.

### sticky-app-header-dark: Dark sticky app header with brand tile, mono subtitle and action buttons

- **Category / scores:** app-shell-desktop-mobile; reuse 3, maturity 3, coupling medium, effort S
- **Paths:** `exhibitors.html:69-111`
- **What it is:** Top strip (rust, 12px tracking-wider: left date, centre pulsing gold dot + message, right 'Exit to Home' link) above a sticky z-40 header: bg #171717/95 with backdrop-blur-md and border-b #262626; brand tile = 32px rust circle 'DD' + 'DESIGN DEMOCRACY' Uncut Sans 700 + 10px mono 'Directory' chip + 11px mono subtitle; right side Export CSV (secondary) and Back to Main Site (rust) buttons. max-w-7xl, px-4 sm:px-6 lg:px-8.
- **Interface:** Static markup; hard-coded copy
- **Evidence and defects:** Screenshots 02 to 04 and 06. At 390px the brand text wraps and the Directory chip overlaps the subtitle. Header measures 79.5px but the controls bar below is hard-coded sticky top-[61px], so 18.5px of the controls are hidden under the header while scrolled.
- **External:** Tailwind CDN
- **To parameterize:** Props: brand {mark, name, badge, subtitle}, actions[], strip message; compute sticky offsets from header height (CSS var).

### site-footer-columns-newsletter: Marketing footer: banner image + tagline, newsletter band, four link columns, legal strip

- **Category / scores:** layout-page-template; reuse 4, maturity 3, coupling medium, effort M
- **Paths:** `index.html:121-125 (banner, newsletter, link columns, legal)`; `styles.css:148 (.footer-newsletter-form-container)`
- **What it is:** Full-bleed photo banner aspect 429/540 mobile to 1512/540 desktop with centred uppercase Uncut Sans 800 tagline (#FFFEFA); 'STAY UPDATED' band with email form; hairline #9F9E9E80; four columns (EVENT, ALLIED ACTIVITIES, COMPANY, CONNECT) with 12px/700 uppercase #9F9E9E headers and 14px/20.8px links (lucide icons for Press, Instagram, YouTube); legal strip 14px #9F9E9E with copyright and social links; max-w-[1600px]. Mobile and desktop column sets are duplicated markup.
- **Interface:** Static markup
- **Evidence and defects:** Renders; two empty 10px legal disclaimer paragraphs lost in the scrape; 13 of the 14 internal footer links (everything except /exhibitors) point at pages that do not exist in this repo.
- **External:** lucide icons (inline SVG)
- **To parameterize:** Footer({columns: [{title, links[]}], newsletter, legal, banner}) rendering one responsive column set.

### uppercase-cta-button: Square uppercase CTA button (charcoal, YouTube-red and submit variants)

- **Category / scores:** ui-component; reuse 4, maturity 3, coupling low, effort S
- **Paths:** `index.html:84-99 (a.inline-flex.bg-[#1E1E1E] x15)`; `styles.css:148 (hover/active utilities)`
- **What it is:** Inline-flex, no radius, bg #1E1E1E hover #1a1a1a active #0d0d0d, white Roboto 700 uppercase leading-1 tracking 0.02em, padding 15x10 (14px text) then md 16x12 (16px text), gap 3px; red variant #E90F13 hover #c00d11 active #a00a0e (13px mobile / 0.9375rem md); submit variant 93x43 with disabled:opacity-60.
- **Interface:** Anchor or button with utility classes
- **Evidence and defects:** Same class string repeated 15 times for 'VIEW ALL ...' / 'MORE IN ...' / 'EXPLORE FEATURES' actions. No :focus-visible ring anywhere in the repo.
- **External:** Tailwind CSS
- **To parameterize:** Button({variant: solid|brand|youtube, size, as}) with cva-style variants and a focus-visible ring token.

### media-card-kicker: Editorial media card: ratio image, coloured kicker, title, clamped excerpt, byline

- **Category / scores:** ui-component; reuse 5, maturity 4, coupling low, effort M
- **Paths:** `index.html:84,90-99 (DD Talks, Special Exhibitions, DD Focus, Magazine, Newsroom sections; the file is minified into about 140 very long lines)`
- **What it is:** Column with gap 6px (md 8px): overflow-hidden image box with fixed aspect ratio (246/145 to 390/230 video; 362/362 to 682/681 magazine; 171/171 to 390/230 news; 300/326 to 353/375 exhibition) and hover scale-105 500ms; kicker Uncut Sans 600 uppercase 10px/12px in a category colour (#E76181 talks and exhibitions, #A6362C focus, #027980 magazine); title Roboto 700 15/17px; excerpt line-clamp-2; byline 13/15px #9F9E9E. Wrapped in one anchor.
- **Interface:** Markup only; ratio and kicker colour set per instance
- **Evidence and defects:** The most repeated unit in the repo: the card title/body typography classes (text-[0.9375rem] md:text-[1.0625rem] leading-[1.1875rem] md:leading-[1.3125rem]) appear 179 to 186 times with identical values. Images are 143 hotlinked WordPress uploads with loading=lazy and decoding=async. Gallery tiles use alt='' even though they are captioned content.
- **External:** Tailwind CSS
- **To parameterize:** MediaCard({image, ratio, kicker, kickerTone, title, excerpt, byline, href}); tones from semantic tokens; aspect via CSS var.

### speaker-person-card: Speaker / person card (portrait ratio, name, role clamp)

- **Category / scores:** ui-component; reuse 4, maturity 3, coupling low, effort S
- **Paths:** `index.html:84 (10 speakers, mobile list + desktop 3-up track)`
- **What it is:** Portrait image aspect 300/326 (mobile) to 345/375 (md), object-cover; name Roboto 700 15/17px; role line-clamp-2 400 weight; gap 6px/2px; mobile card width calc(100% - 80px) to show the next card.
- **Interface:** Markup only
- **Evidence and defects:** 10 speakers rendered twice (mobile scroller and desktop track) = duplicated DOM.
- **External:** Tailwind CSS
- **To parameterize:** PersonCard({photo, name, title}); one DOM with responsive layout.

### hero-crossfade-slider: Auto-advancing full-viewport hero slider with dot pager (image / video-thumb / link slides)

- **Category / scores:** ui-component; reuse 4, maturity 3, coupling low, effort M
- **Paths:** `index.html:84 (#home-banner)`; `app.js:90-154`
- **What it is:** h-screen section with 3 absolutely stacked slides crossfaded by toggling inline opacity and z-index (Tailwind transition-opacity duration-1000); 6000ms auto-advance, pause on mouseenter, resume on mouseleave; pager = three buttons 4px tall, 10px wide (inactive, white/50) or 30px wide (active, #F6B401), aria-label 'Go to slide N'; slide 2 is a YouTube thumbnail with a 100x68 rounded-2xl play button (#212121/80, hover #FF0000).
- **Interface:** Hooks: #home-banner, bottom buttons; constants slideDuration 6000
- **Evidence and defects:** Verified: slide opacity changes after 6s. Gaps: no reduced-motion, no pause button, no keyboard arrows, 4px-tall pager hit area, first image not marked high priority, h-screen (100vh) clips on mobile browser chrome. Selector depends on 'section > div.absolute.inset-0'.
- **To parameterize:** Carousel({slides[], interval, fade, pager}) with prefers-reduced-motion off-switch, pause control, keyboard and 44px pager targets.

### step-carousel-counter: Step carousel with n/N counter and arrow buttons (desktop translate, mobile swipe)

- **Category / scores:** ui-component; reuse 4, maturity 1, coupling low, effort M
- **Paths:** `index.html:84 (speakers), index.html:92 (DD Focus)`; `app.js:159-225`
- **What it is:** Desktop: flex track of cards each flex-basis calc((100% - 36px)/3) with 18px gaps moved by translateX(calc(-i * (card + 18px))) over 450ms expo-out; arrows are text glyph buttons '←' '→' (w-11px) with enabled:text-[#1E1E1E] disabled:opacity-30 and a 'n/10' counter in Helvetica 1.125rem #9F9E9E underlined. Mobile: overflow-x-auto hide-scrollbar list with a touchstart/touchend swipe (40px threshold) calling scrollBy.
- **Interface:** Hooks currently found by text content; should be data-carousel attributes
- **Evidence and defects:** BROKEN in this repo: initSpeakersCarousel calls document.querySelector('button:contains("←")'), an invalid selector, which throws a DOMException; the exception aborts the DOMContentLoaded handler so initVideoModal and initNewsletterForm never run either. Probed: clicking the next arrow leaves transform unchanged. Arrow buttons have no aria-label (text glyph only).
- **To parameterize:** Carousel({itemsPerView, gap, counter}) using scroll-snap + buttons with aria-labels; isolate each init in try/catch.

### peek-scroller-mobile: Mobile peek scroller (cards at calc(100% - 80px), hidden scrollbar)

- **Category / scores:** ui-component; reuse 4, maturity 3, coupling low, effort S
- **Paths:** `index.html:84,90-92 (div.hide-scrollbar.flex.overflow-x-auto, about 8 instances)`; `styles.css:74-80`
- **What it is:** Horizontal flex list, gap 20px, overflow-x-auto overflow-y-hidden, .hide-scrollbar (scrollbar-width none, ::-webkit-scrollbar none), children flex-shrink-0 with width calc(100% - 80px) (or calc((100% - 20px)/1.7) for video cards) so the next card peeks in; swapped for a grid or fixed track at md.
- **Interface:** CSS utility .hide-scrollbar
- **Evidence and defects:** Used for speakers, talks, focus, special exhibitions. No scroll-snap, so cards stop at arbitrary offsets. Hidden scrollbar removes the affordance for desktop mouse users.
- **To parameterize:** Scroller({peek, gap, snap}) with scroll-snap-type x mandatory.

### partner-tier-accordion: Sponsor-tier accordion with logo wall (rust band, white open panel)

- **Category / scores:** ui-component; reuse 4, maturity 2, coupling medium, effort M
- **Paths:** `index.html:99 (#partner-header-*, #partner-content-*)`
- **What it is:** Section background #A6362C; heading 'DD PARTNERS 2026' (5rem on md); 9 tier headers (Title, Platinum, Gold, Silver, Associate, Mot, Launch Party, Satellite Party, VIP Lounge Sponsor) as full-width buttons 1.375rem/30px Uncut Sans 700 uppercase, transparent with 1px #9F9E9ECC separators; the open one turns white with black text; panels use role=region with max-height and opacity transitions (duration-500), logos h18/w85 (md h100/w200) object-contain with gap-x-110px and hover:opacity-80. aria-expanded and aria-controls are present.
- **Interface:** ARIA pattern: button[aria-expanded][aria-controls] + div[role=region]
- **Evidence and defects:** Probed: clicking a header changes nothing (aria-expanded stays false, max-height stays 0px): the toggle logic from the original React app was not ported to app.js. A hidden duplicate measuring row (invisible absolute aria-hidden) sits in every panel. 'Mot Sponsor' tier label looks truncated; 'SUNROOOF' alt typo.
- **To parameterize:** Accordion({items, multiple}) with real toggle JS or <details>; LogoWall({logos, size}) as a separate component.

### video-lightbox-modal: YouTube lightbox modal (Esc, backdrop, iframe reset)

- **Category / scores:** ui-component; reuse 4, maturity 2, coupling low, effort S
- **Paths:** `index.html:133 (#dd-video-modal)`; `app.js:230-294`; `styles.css:111-114`
- **What it is:** Fixed inset-0 z-100 flex, bg-black/90, 16:9 max-w-4xl container with rounded-lg and shadow-2xl, 40px round close button (white on black/60, hover red-600); openVideo(id) sets iframe src to youtube.com/embed/ID?autoplay=1&rel=0 and locks body scroll, closeVideo clears src; also intercepts any youtu.be / youtube.com/watch link and parses the id.
- **Interface:** Hooks: #dd-video-modal, #dd-video-iframe, #dd-video-modal-close, button[aria-label='Play video']
- **Evidence and defects:** Never initialises because of the carousel exception (probed: play click leaves modal display none). role=dialog without aria-modal or label, no focus trap or return focus, not youtube-nocookie.
- **External:** YouTube iframe
- **To parameterize:** VideoModal({provider, id}) using the native <dialog>, nocookie domain, focus management.

### skeleton-shimmer-placeholders: Skeleton blocks and shimmer overlay

- **Category / scores:** ui-component; reuse 3, maturity 1, coupling low, effort S
- **Paths:** `index.html:84,92,99 (animate-pulse bg-gray-100 blocks)`; `index.html:100-105 (<style> @keyframes shimmer, shimmer overlays)`; `styles.css:148`
- **What it is:** Fixed-size placeholders (h-320px full width, h-600px, 822x250px) with animate-pulse bg-gray-100, a shimmer gradient on 7 overlays (linear-gradient 90deg transparent, rgba(255,255,255,.15), transparent; background-size 200%) over the Instagram frames, and a 40px border-spinner.
- **Interface:** Tailwind animate-pulse, custom keyframes shimmer
- **Evidence and defects:** In this static repo the placeholders never resolve: 3 sections show grey boxes forever (lazy sections whose data loader was not ported).
- **To parameterize:** Skeleton({shape, lines, ratio}) bound to loading state; unmount when data arrives.

### social-embed-reel-carousel: Instagram reel embed carousel with loading overlay

- **Category / scores:** ui-component; reuse 2, maturity 1, coupling medium, effort M
- **Paths:** `index.html:105 (Follow Design Democracy section, 7 iframes)`
- **What it is:** Row of 7 cards (w-[85vw] min-w-[260px] mobile, calc((100%-90px)/4) md), each 740px tall with rounded-sm border-gray-100 shadow-sm containing an instagram.com/reel/.../embed/captioned iframe under a bg-black/30 + shimmer overlay ('Loading Instagram...'); arrows with aria-label Previous/Next reel and a '1-1/7' counter; handle link @designdemocracy.in hover teal.
- **Interface:** Static markup
- **Evidence and defects:** The overlay (z-20, opacity 1, pointer-events auto) is never removed in this repo, so all 7 reels are permanently covered; iframes lack loading=lazy.
- **External:** Instagram embed iframes
- **To parameterize:** Lazy embed wrapper that removes its overlay on iframe load or timeout.

### pill-tabs-with-counts: Pill tabs with mono counts (horizontal scroll)

- **Category / scores:** ui-component; reuse 5, maturity 3, coupling low, effort S
- **Paths:** `exhibitors.html:222-239 (.hall-tab, .role-filter)`; `exhibitors.html:653-684`
- **What it is:** Rounded-full buttons px-3 py-1.5 text-xs: active = bg-white text-black font-semibold shadow-sm, inactive = text-gray-300 hover:text-white hover:bg-#252525; trailing count in 11px mono at 70-75% opacity; container min-w-max inside overflow-x-auto. A secondary chip group (rounded, 11px) filters role.
- **Interface:** data-hall attribute + .hall-tab.active
- **Evidence and defects:** Works (filters data live). Counts are hard-coded (47/46/45/66) and disagree with the data (48/47/47/62). No role=tablist/tab or aria-selected, toggled via classList add/remove, buttons not keyboard-arrow navigable.
- **External:** Tailwind CDN
- **To parameterize:** Tabs({items:[{value,label,count}], value, onChange}) with roving tabindex and aria-selected; counts computed.

### segmented-view-toggle: Segmented icon + label view switcher (Cards / Table / Floor Plans)

- **Category / scores:** ui-component; reuse 4, maturity 3, coupling low, effort S
- **Paths:** `exhibitors.html:196-218 (#btnViewCards, #btnViewTable, #btnViewMaps)`; `exhibitors.html:687-715`
- **What it is:** Container rounded-lg bg-#121212 border-#333 p-1; three buttons px-2.5 py-1.5 rounded text-xs with 14px outline icons (Heroicons-style) and labels hidden below md; active = bg-ddRed text-white. switchView() hides/shows three view containers and re-renders.
- **Interface:** ids btnView*, view containers #cardsView #tableView #mapsView
- **Evidence and defects:** Works; icons-only on mobile with title attribute. No aria-pressed/radiogroup semantics.
- **External:** Heroicons-style inline SVG
- **To parameterize:** SegmentedControl({options, value}) with role=radiogroup.

### status-badge-pills: Semantic badge pills (hall colours, sponsor-tier roles, headline)

- **Category / scores:** ui-component; reuse 5, maturity 3, coupling medium, effort S
- **Paths:** `exhibitors.html:368-396 (getHallBadgeClass, getRoleBadge)`
- **What it is:** Hall badges: A blue-900/30 + blue-300 + blue-800/50, B amber, C emerald, D rose, default gray-800. Role pills (rounded-full, 10px/600 uppercase tracking-wider, /20 bg, /40 border): Title amber, Platinum slate, Gold yellow, Associate/Silver cyan, other headline roles purple (VIP Lounge, Curated Pavilion). Stall chip = mono bold #262626 with #3A3A3A border.
- **Interface:** Functions returning class strings / HTML strings
- **Evidence and defects:** Visible in screenshots 02 and 03; Platinum pill wraps to two lines in the card header. Operator-precedence bug: `item.role && x.includes('associate') || item.role.toLowerCase().includes('silver')` throws if role is undefined; role matched by substring.
- **External:** Tailwind CDN
- **To parameterize:** Badge({tone: info|success|warning|danger|neutral|accent, size}) + a tone map; role-to-tone mapping in data, not substring matches.

### stat-counter-strip: KPI counter strip (mono numerals, 2 to 4 columns, dividers)

- **Category / scores:** ui-component; reuse 5, maturity 3, coupling low, effort S
- **Paths:** `exhibitors.html:130-148 (#statTotalExhibitors, #statHallsCount, #statSponsorsCount, #statFilteredCount)`
- **What it is:** Grid 2 cols (4 from sm) in a rounded-xl #1A1A1A card with border #2B2B2B; each cell: 20px bold mono numeral (white, gold, white, rust) over a 10px uppercase tracking-wider gray-400 label, separated by border-r. 'Showing' count updates live with filters.
- **Interface:** Markup + id hooks
- **Evidence and defects:** Screenshot 02. Rust numeral on near-black is 2.84:1 (fails AA). Static numbers 204/4/16 duplicated in copy.
- **External:** Tailwind CDN
- **To parameterize:** StatStrip({items:[{label, value, tone, delta}]}) with tabular-nums and AA tones.

### empty-state-block: No-results empty state with reset action

- **Category / scores:** ui-component; reuse 5, maturity 3, coupling low, effort S
- **Paths:** `exhibitors.html:308-321 (#noResultsState)`
- **What it is:** Centered 64px circle (bg #1E1E1E, border #333) with a 32px sad-face outline icon, Uncut Sans 700 heading 'No matching exhibitors found', 14px gray-400 helper text max-w-sm, secondary 'Reset All Filters' button (#262626, border #3A3A3A) which also resets tabs and select.
- **Interface:** Markup + #btnResetFilters
- **Evidence and defects:** Triggered when filter result is empty in cards and table views.
- **To parameterize:** EmptyState({icon, title, body, action}).

### directory-listing-card: Directory listing card (chips, initial avatar, description, action bar)

- **Category / scores:** ui-component; reuse 4, maturity 3, coupling medium, effort M
- **Paths:** `exhibitors.html:427-499 (renderCards)`; `exhibitors.html:58-65 (.card-transition)`
- **What it is:** bg #191919, border #2B2B2B hover #444, rounded-xl p-5; header row = mono stall chip + hall badge (left), role pill (right); 36px rounded-lg initial tile (gold letter, #242424) + Uncut Sans 700 title + 11px category; 12px description gray-400; action bar border-t #262626 with rust 'Visit Website' button + mono hostname; hover lift translateY(-3px) with shadow 0 12px 24px -10px rgba(0,0,0,.5) over 200ms expo-out.
- **Interface:** renderCards(data) string template
- **Evidence and defects:** Screenshot 02. Rendered with innerHTML template literals and unescaped ${item.brand}/${item.description} (XSS if data is ever user-supplied). 119 of 204 descriptions are one of four generic filler sentences, so cards look repetitive.
- **External:** Tailwind CDN
- **To parameterize:** ListingCard({title, subtitle, chips[], badge, description, href}) escaped by the framework; avatar from initials or logo.

### dark-data-table: Dark data table (mono uppercase header, divided rows, badge cells)

- **Category / scores:** ui-component; reuse 5, maturity 2, coupling medium, effort M
- **Paths:** `exhibitors.html:258-277`; `exhibitors.html:501-545 (renderTable)`
- **What it is:** rounded-xl overflow-hidden wrapper (bg #181818, border #2B2B2B, shadow-xl) with overflow-x-auto; table text-xs; thead bg #202020 mono 11px uppercase tracking-wider gray-300; rows py-3 px-4, divide-y #262626, hover #1E1E1E; columns Stall (mono bold), Brand (title + 1-line clamped description), Hall badge, Category, Role badge or 'Exhibitor', Website (gold hostname + external-link icon, right aligned).
- **Interface:** renderTable(data)
- **Evidence and defects:** Screenshot 03. No sorting, pagination, sticky header, column visibility or row selection; innerHTML rendering; fixed width classes w-28/w-32/w-40/w-44. 66 of 204 website cells resolve to instagram.com and 6 to designdemocracy.in.
- **External:** Tailwind CDN
- **To parameterize:** DataTable({columns, rows, sort, density}) with sticky head, sorting, empty and loading states.

### collage-gallery-grid: Asymmetric captioned collage gallery (absolute percent layout)

- **Category / scores:** layout-page-template; reuse 2, maturity 2, coupling high, effort M
- **Paths:** `index.html:105 (Throwback to DD 2025)`
- **What it is:** Desktop: a relative box with padding-bottom 38% and six absolutely positioned tiles (e.g. left 0% top 7.2% width 19.99%; left 45.58% top 0.11% width 25.07%) each with its own aspect ratio and a 1.125rem/1.2 #3A3A3B caption; mobile: 2-col grid with 20-21px gaps and hand-tuned aspect ratios (210/346, 171/171, 362/208).
- **Interface:** Static markup
- **Evidence and defects:** Pixel positions were copied from a design export; tiles have alt='' despite captions.
- **To parameterize:** Collage({tiles:[{img, x, y, w, ratio, caption}]}) or CSS grid areas.

### directory-search-filter-console: Sticky search + select + view toggle + tabs filter console with live count

- **Category / scores:** search-filtering; reuse 5, maturity 3, coupling medium, effort M
- **Paths:** `exhibitors.html:153-249`; `exhibitors.html:398-425 (getFilteredData)`; `exhibitors.html:594-670`
- **What it is:** Sticky bar (bg #171717, border-b #2A2A2A, shadow-lg): full-width search input with leading icon, clear button that appears when non-empty and a '/' kbd hint (md+); '/' focuses, Esc blurs; category select (9 options + 'All Categories (10+)'); view toggle; hall pill tabs; role chips (All, Headline Anchors Only, Exhibitors Only). getFilteredData ANDs hall, category (substring of free-text category), role and a case-insensitive substring search across brand, stall, category, description, hall; statFilteredCount and empty state update on every keystroke.
- **Interface:** Element ids searchInput categoryFilter btnClearSearch + data-hall/data-role attributes; state vars currentHall currentCategory currentRole searchQuery
- **Evidence and defects:** Probed: search 'A9' returns 2; dropdown counts 17/34/7/51/38/6/2/33/5; 88 of 204 records match none of the 9 dropdown options (70 distinct free-text categories). Input has no label/aria-label and no search role; filters are not reflected in the URL; no debounce (fine at 204 rows).
- **External:** Tailwind CDN
- **To parameterize:** FilterBar({search, facets[], views[]}) with typed facets, URL sync, aria labels and a controlled category taxonomy.

### newsletter-signup-form: Newsletter signup (inline field + submit, fake success state)

- **Category / scores:** forms-validation; reuse 4, maturity 1, coupling low, effort S
- **Paths:** `index.html:122 (form in 'STAY UPDATED')`; `app.js:299-317`
- **What it is:** Single-row form h-53px, 1px black border, email input (12px uppercase placeholder 'NAME@EMAIL.COM' #9F9E9E, autocomplete=email, outline-none) and 93x43 charcoal SUBMIT button; handler: empty input triggers alert('Please enter a valid email address.'), otherwise the button text becomes 'SUBSCRIBED plus a check-mark glyph' on #2e7d32, input cleared and disabled. A min-h-20 status div under the form is empty.
- **Interface:** Hook: button text === 'SUBMIT' (text-matching)
- **Evidence and defects:** No network call, no validation beyond non-empty, uses blocking alert(); never attached anyway (init aborted by the carousel exception). Probed: after click button text stays SUBMIT and the browser performs a native GET submit.
- **To parameterize:** EmailCaptureForm({action, onSuccess}) with label, validation message region (aria-live), disabled-while-pending, API integration.

### csv-export-action: Client-side CSV export of the filtered set

- **Category / scores:** documents-pdf-export; reuse 4, maturity 2, coupling low, effort S
- **Paths:** `exhibitors.html:565-592 (exportToCSV)`; `exhibitors.html:100 (#btnExportCSV)`
- **What it is:** Builds header + rows with every cell double-quoted and quotes doubled, prefixes a UTF-8 BOM, creates a data:text/csv URI via encodeURI, clicks a temporary anchor; filename design_democracy_exhibitors_<hall>.csv; export reflects the current filters. Empty set shows alert('No exhibitors to export!').
- **Interface:** exportToCSV()
- **Evidence and defects:** Works for current data (no '#' characters). encodeURI leaves '#' unescaped, so any value containing '#' would truncate the file; Blob + URL.createObjectURL is the safe route. No formula-injection guard (=, +, -, @).
- **To parameterize:** exportCsv({rows, columns, filename}) using Blob, injection-safe.

### display-hero-intro-block: Giant uppercase display title + stat/tagline/CTA row

- **Category / scores:** layout-page-template; reuse 4, maturity 3, coupling medium, effort S
- **Paths:** `index.html:84 (h1.home-intro-heading after #home-banner)`; `styles.css:148 (.home-intro-heading)`
- **What it is:** H1 'DESIGN / DEMOCRACY 2026' with three responsive breakpoints of line breaks (stacked with right-aligned '2026' on mobile, inline on lg, 2xl variant), word-spacing .05em to .4em at md; below it a 3-part row: '15K+ Visitors' | '204+ Exhibitors ->' link | tagline paragraph (359px wide) + charcoal CTA 'VIEW EVENT SCHEDULE'.
- **Interface:** Static markup
- **Evidence and defects:** Screenshot 01. Three duplicated spans toggled by hidden/lg:hidden/2xl:hidden to control wrapping; scales to 155px at 1440.
- **To parameterize:** Hero({title: [lines], stats[], tagline, cta}) with container-query-based wrapping.

### editorial-section-header: Section header pair (title + intro + action) with mobile and desktop variants

- **Category / scores:** layout-page-template; reuse 4, maturity 3, coupling low, effort S
- **Paths:** `index.html:84-105 (every section opener)`
- **What it is:** Title (uppercase Uncut Sans, two scales) left, optional paragraph (max-w-[650px] 15/17px), CTA right on md+; mobile stacks title, paragraph and CTA with 20px gaps and drops tracking to -0.03em; section rhythm px 20/30/40, pb 40-60 (md 120), spacer divs md:h-[120px] h-[60px].
- **Interface:** Static markup
- **Evidence and defects:** Duplicated per breakpoint (md:hidden and hidden md:flex copies) in 6 sections.
- **To parameterize:** SectionHeader({title, description, action, size}).

### directory-page-template: Directory page template (strip, header, hero + stats, sticky console, three views, empty, footer)

- **Category / scores:** layout-page-template; reuse 4, maturity 2, coupling medium, effort M
- **Paths:** `exhibitors.html`
- **What it is:** Dark list page: announcement strip, sticky header, hero with pill eyebrow (rust/10 bg, rust/30 border, 12px uppercase), 36px H1 and stat strip, sticky filter console, main max-w-7xl with grid 1/2/3 columns gap-5 (cards), table or floor-plan viewer, empty state, footer (#141414, 12px gray-500, three links). Uses flex min-h-screen column so the footer sticks to the bottom.
- **Interface:** Single HTML file with inline script
- **Evidence and defects:** Screenshots 02 to 04 and 06. Tailwind Play CDN script is render-blocking and logs a production warning; 63KB dataset inlined in the HTML (duplicate of data/exhibitors_enriched.json). Footer link 'Home Clone' exposes that this is a clone of designdemocracy.in.
- **External:** Tailwind Play CDN
- **To parameterize:** ListPage({header, hero, filters, views, empty}) bound to a data adapter.

### festival-home-page-template: Event landing page composition (ticker, hero, speakers, content rails, partners, press, social, gallery, footer)

- **Category / scores:** layout-page-template; reuse 3, maturity 2, coupling high, effort L
- **Paths:** `index.html`; `app.js`; `styles.css`
- **What it is:** Ordered sections: announcement ticker; sticky nav; full-screen hero slider; giant title + stats; 'The Voices That Will Lead' speaker carousel; DD Talks rail; Special Exhibitions split hero (773px) + cards; DD Focus; Magazine two-up + 'Fresh Perspectives'; rust Partners accordion; Newsroom (3 press cards + portrait); Instagram follow; Throwback collage; footer banner; newsletter; link columns; legal. Page gutters 20/30/40px, vertical rhythm 40/60/120px.
- **Interface:** Static HTML
- **Evidence and defects:** Rendered end to end (13,671px tall at 1440). Contains 154 images (143 hotlinked from admin.designdemocracy.in), 33 unique internal links of which only /exhibitors resolves, 6 /_next/static/media image URLs that 404, and 3 dead skeleton sections (320px, 600px and 250px grey blocks).
- **External:** Tailwind CSS, lucide
- **To parameterize:** Assemble from MediaCard, SectionHeader, Carousel, Accordion, Footer modules driven by a content model.

### floor-plan-viewer: Floor plan viewer (hall tabs, title, full-size link)

- **Category / scores:** domain-vertical; reuse 3, maturity 2, coupling medium, effort M
- **Paths:** `exhibitors.html:279-306`; `exhibitors.html:347-352 (mapDetails)`; `exhibitors.html:718-733`; `assets/images/floorplans/*.png`
- **What it is:** Header card with four rust/neutral tab buttons (Hall A-D) and a framed viewer: title in Uncut Sans, gold mono 'View Full High-Res' link, image container max-h-[750px] overflow-auto on #0E0E0E with the PNG (1024x576; Hall D 576x1024 portrait).
- **Interface:** mapDetails object; data-map attribute
- **Evidence and defects:** Screenshot 04. Plans are photographs of printed boards, not vector or interactive: no stall hotspots, no search-to-map highlight, labelled 'High-Res' although 1024px. The initial 'View Full High-Res' href is /designdemocracy/assets/images/..., which the vercel.json rewrite maps to /assets/ (destination lacks $1), so Hall A's link breaks on Vercel.
- **To parameterize:** PlanViewer({plans:[{id,image}], hotspots}) with SVG overlay and search linkage.

### seo-meta-jsonld-head: SEO head: title/description, Open Graph, Twitter, JSON-LD WebSite and Organization

- **Category / scores:** content-seo-marketing; reuse 4, maturity 3, coupling low, effort S
- **Paths:** `index.html:1-58`
- **What it is:** Title and description, og:title/description/url/site_name/type, twitter:card summary_large_image with title/description, favicon (SVG), two JSON-LD blocks: WebSite with SearchAction (target /search?q={search_term_string}) and Organization (name, url, logo, sameAs Instagram + YouTube).
- **Interface:** Static head tags
- **Evidence and defects:** No og:image or twitter:image (so summary_large_image has no image), no canonical, no Event schema (the highest value type for a festival), SearchAction points at a page that does not exist, directory page has only title and description (no OG, no JSON-LD).
- **To parameterize:** Head({title, description, image, canonical, jsonld[]}) with Event/Organization/WebSite builders.

### cta-kicker-copy-conventions: Event-site copy conventions (uppercase CTAs, category kickers, metric shorthand)

- **Category / scores:** content-seo-marketing; reuse 2, maturity 2, coupling medium, effort S
- **Paths:** `index.html (visible copy)`; `exhibitors.html (visible copy)`; `data/exhibitors_master_directory.md`
- **What it is:** Sentence-case body copy, UPPERCASE headings and CTAs ('VIEW ALL TALKS', 'READ ALL ARTICLES', 'SUBSCRIBE ON YOUTUBE'), kicker = series name ('DD TALKS', 'SPECIAL EXHIBITIONS'), meta = 'YEAR, SERIES' ('2025, DD Talks'), metrics as 'NN+' ('15K+ Visitors', '204+ Exhibitors ->'), tagline 'Design for the People. Powered by the Community.', date 'September 18-19-20, 2026'. No exclamation marks anywhere in the visible copy.
- **Interface:** Copy deck
- **Evidence and defects:** Counted from the rendered DOM text. Directory page uses a different register ('Telemetry Counters', 'Verified On-Ground Layout Database', 'Headline Anchors') and a different date format ('Sept 18-20, 2026').
- **To parameterize:** Copy tokens file with voice rules, CTA verb list and date/number formatters.

## Coverage

Command run at the end: `git -C /home/user/dd ls-files | cut -d/ -f1-3 | sort | uniq -c | sort -rn | head -60` (21 tracked files; no directory has more than 4 files).

| Path | What it is | Covered by |
|---|---|---|
| index.html (214KB, 143 lines) | Home page markup, head meta, JSON-LD | Structural outline of every section; modules media-card-kicker, hero-crossfade-slider, partner-tier-accordion, footer, etc. |
| exhibitors.html (99KB, 739 lines) | Directory page, Tailwind CDN config, inline dataset and JS | Read in full; modules directory-*, dark-data-table, status-badge-pills, floor-plan-viewer, csv-export-action |
| styles.css (88KB, 148 lines) | Custom CSS + compiled Tailwind | Hand-written lines read; compiled line mined for variables, keyframes, media queries, font-face (tokens sections) |
| base.css (85KB, 3 lines) | Unlinked Next.js font-face dump with ../media paths | Skimmed; dead file, recorded in Inconsistencies |
| app.js (9KB, 317 lines) | Sticky nav, drawer, hero slider, carousel, video modal, newsletter | Read in full; modules scroll-reveal-sticky-nav, fullscreen-menu-drawer, hero-crossfade-slider, step-carousel-counter, video-lightbox-modal, newsletter-signup-form |
| vercel.json | cleanUrls, rewrites, font cache and nosniff headers | Read; font caching in font-face-variable-fallback-kit; rewrite bug in Inconsistencies (deployment details belong to the platform lens) |
| README.md | Only documentation (feature claims, structure) | Read; claims compared with behaviour |
| data/exhibitors_enriched.json (204), brand_websites.json (187), exhibitors_master_directory.md | Exhibitor dataset and text export | Profiled for schema, categories (70), roles (13), link domains and copy quality; data itself is client content, not a module |
| assets/fonts (2 woff2) | Uncut Sans Variable 78KB, Roboto latin 37KB | Probed which font renders (CDP); font-face-variable-fallback-kit |
| assets/images (logo.png, sticky-logo.svg, menu icons) | Brand mark and icons | Viewed; colours extracted; excluded from modules (brand IP) |
| assets/images/floorplans (4 PNG, 1024px) | Hall plans | Hall A viewed in screenshot 04; floor-plan-viewer |
| .gitignore | OS files, node, vercel | Read; nothing relevant |

Not present in the repo (so not covered): CLAUDE.md, AGENTS.md, gemini.md, findings.md, progress.md, task_plan.md, WORK_LOG.md, TODO.md, PRD, PRODUCT.md, DESIGN.md, architecture/, docs/, tests, package.json, any build tooling, any backend. No secrets were found (scanned for key/token/password patterns; none). Screenshots saved under `shots/` (6): `01-home-desktop-intro-sticky-nav.jpg`, `02-exhibitors-cards-desktop.jpg`, `03-exhibitors-table-desktop.jpg`, `04-exhibitors-floorplan-desktop.jpg`, `05-home-desktop-partners.jpg`, `06-exhibitors-mobile.jpg`.
