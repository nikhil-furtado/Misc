# rolo (Rolodex AI) - EXPERIENCE lens survey

Repo: `/home/user/rolo` (Flutter 3.27+/Dart ^3.6.2 mobile app "Rolodex AI", plus a Next.js backend in `backend/` that has no UI beyond the untouched create-next-app template). Lens: how the product looks, feels and reads. All paths below are relative to the repo root. Everything here was read from source; the app could not be run (no Flutter SDK in this sandbox), so the two images in `shots/` are renders of the token values, not screenshots of the app.

Headline: a coherent dark-glass design language with a small, real token layer (`lib/app/theme/`, 5 files, 4 of them token/theme code) and 5 shared widgets, wrapped around ~16 screens that mostly re-implement the same handful of patterns privately. The token ideas are strong and reusable; the component layer is thin, duplicated and dark-locked; there are no tests, no localisation, no accessibility semantics, no skeletons and no reduced-motion handling.

## Design language

**Personality.** "Refined dark glassmorphism with restrained accents" (gemini.md, "Architectural Invariants" 5 and "Color System"). Deep navy ground (`#0B0F19`), slightly lighter navy panels (`#141B2D`), hairline white borders at 8% opacity, one soft violet accent (`#7C74FF`) used for active state and CTAs, muted teal and pink as rare secondaries, and a traffic-light green/amber/red set for health. Typography pairs a geometric grotesque for headlines and big numbers (Space Grotesk) with a neutral UI sans (Inter). Icons are one family (Phosphor, Bold weight). Surfaces are flat: elevation is 0 everywhere and depth comes from a four-step surface ladder, 1px borders and a backdrop blur on cards and the bottom nav.

**Tone.** Aspirational, "premium" networking-power-user voice: "Your Network, Supercharged.", "Hyper-Premium AI Member", "Network Intelligence", "Tier 1 Alpha", "True Fans". Friendly-casual in empty and error states ("Needs Love" smart list). Emoji are used as system-status prefixes and list icons.

**Target audience.** A single "power networker / entrepreneur with 10,000+ contacts" (PRD-RolodexAI.md, "Context"); the app is explicitly solo-user first with team/VA access deferred. Mobile-first, portrait, thumb-reachable bottom nav. iOS and Android first, web third (gemini.md invariant 6).

**Brand rules that exist in writing** (gemini.md): 
- WCAG AA, 4.5:1 minimum text contrast (violated in practice, see Inconsistencies and the contrast table under Tokens).
- Glass cards: blur sigma 12, surface at 85-90% opacity, 1px border white at 8-10%, no neon glow borders.
- Glow only on the active nav item and primary CTA; gradient only on primary CTA and progress rings (not followed: gradients appear on the splash logo, chart lines, pipeline bars, page background and profile banner; no glow exists on nav or CTA).
- One bottom nav on every main screen with 5 identical tabs (followed, via ShellRoute).
- One card widget everywhere, `GlassCard` (partly followed: roughly a dozen ad-hoc `Container` cards and tiles exist).
- One type scale, no ad-hoc sizes (not followed: 10 raw `fontSize:` literals outside `AppTypography`).
- 4px spacing grid (8, 12, 16, 20, 24, 32, 48), 16px card radius, 12px input radius, 24px pill radius (followed in tokens; the spacing scale also contains 2, 6, 10 which are off-grid).
- Primary colour for "active states, CTAs, progress indicators, nowhere else" (not followed: tinted icons, section accents and links all use primary).
- Behavioural UX invariants (gemini.md "Behavioral Rules"): offline-first, graceful degradation showing cached data with a "last updated" timestamp, AI-generated content must be clearly labelled, never auto-overwrite user-edited fields, search under 200 ms at 10k contacts, list render under 500 ms.

**Brand identity as shipped.**
- Name: "Rolodex AI" (MaterialApp title, onboarding wordmark with "AI" in the accent colour, share subjects), "Rolo" (iOS `CFBundleDisplayName`, share title, permission copy), "rolo" (pubspec name, Android `android:label`, web `<title>`, PWA manifest name). Three spellings.
- Taglines: "Your Network, Supercharged." (onboarding, pubspec description) vs "YOUR NETWORK, ENRICHED" (splash). Web `<meta description>` and manifest description are still "A new Flutter project."
- Logo: none exists as an asset. Splash uses Material `Icons.auto_awesome` in a 100x100, radius-24 tile with a primary-to-secondary diagonal gradient and a glow (`BoxShadow` primary at 40% opacity, blur 30, spread 5; the only shadow in the app). Onboarding uses Phosphor `rocketLaunch` in a glass tile. iOS AppIcon, Android `ic_launcher`, web icons and favicon are all the stock Flutter logo (verified by viewing `ios/Runner/Assets.xcassets/AppIcon.appiconset/Icon-App-1024x1024@1x.png`). Web `manifest.json` `theme_color`/`background_color` is Flutter's default `#0175C2`. Android and iOS launch screens are plain white (`launch_background.xml`, `LaunchScreen.storyboard`), which flashes white before a dark app.

**Screens at a glance** (routes from `lib/app/router.dart`): `/splash`, `/onboarding` (orphaned, nothing navigates to it), ShellRoute tabs `/home`, `/contacts` (+ `new`, `:id`, `:id/edit`), `/scan`, `/lists` (+ `:id`), `/settings`, and root-level `/search`, `/analytics`.

**Visual evidence.** `shots/tokens-dark.png` and `shots/tokens-light.png` are swatch sheets rendered from the exact token values (fonts fall back to the system sans in the render). They are not app screenshots.

## Tokens

All tokens live in Dart `abstract final class` constants: `lib/app/theme/app_colors.dart` (`AppColors`), `lib/app/theme/app_typography.dart` (`AppTypography`), `lib/app/theme/app_dimensions.dart` (`AppDimensions`), `lib/app/theme/app_theme.dart` (`AppTheme`, builds Material 3 `ThemeData`), barrel `lib/app/theme/theme.dart`. There is no JSON/token source, no `ThemeExtension`, and no generated output. Alpha hex is ARGB (`0x14` = 8%, `0x26` = 15%, `0x0D` = 5%, `0x1F` = 12%, `0xE6` = 90%, `0xCC` = 80%).

### Colour (dark, the primary theme) - `lib/app/theme/app_colors.dart`

| Token | Value | Semantic role |
|---|---|---|
| `background` | `#0B0F19` | App ground (scaffold in dark) |
| `surface` | `#141B2D` | Cards, panels, inputs, sheets, bottom nav (at 90%) |
| `surfaceVariant` | `#1C2538` | Elevated cards, dialogs, snackbar, avatar fills, chip groups |
| `surfaceElevated` | `#212B42` | Highest surface (mapped to `surfaceContainerHigh`; otherwise unused) |
| `surfaceBorder` | `#FFFFFF` at 8% (`0x14FFFFFF`) | Default hairline border, `outline` in dark |
| `surfaceBorderLight` | `#FFFFFF` at 12% (`0x1FFFFFFF`) | Scrollbar thumb |
| `divider` | `#FFFFFF` at 5% (`0x0DFFFFFF`) | `outlineVariant`, dividers |
| `primary` | `#7C74FF` | Accent: CTAs, active nav, links, focus ring |
| `primaryMuted` | `#7C74FF` at 15% | Tinted chip/badge background, detail banner gradient start |
| `primaryDark` | `#5B54D6` | `inversePrimary` (dark) |
| `primaryLight` | `#9B95FF` | `inversePrimary` (light) |
| `secondary` | `#5EC6D4` | Muted teal secondary accent |
| `secondaryMuted` | `#5EC6D4` at 15% | `secondaryContainer` (dark) |
| `tertiary` | `#E8789A` | Rare pink accent (events, true-fan pipeline bar) |
| `success` | `#4ADE80` | Connected, positive delta, healthy |
| `successMuted` | `#4ADE80` at 15% | Positive delta chip background |
| `warning` | `#FBBF24` | Amber states, pending-sync chip, torch on |
| `warningMuted` | `#FBBF24` at 15% | (defined, never referenced) |
| `error` | `#F87171` | Errors, disconnected, destructive |
| `errorMuted` | `#F87171` at 15% | `errorContainer` (dark), negative delta chip |
| `textPrimary` | `#F0F0F8` | Headings, body |
| `textSecondary` | `#A0A3B5` | Subtitles, descriptions |
| `textTertiary` | `#6B6F82` | Timestamps, metadata, inactive nav, section headers |
| `textOnPrimary` | `#FFFFFF` | Text on primary |
| `textDisabled` | `#4A4E60` | (defined, never referenced) |
| `glassBackground` | `#141B2D` at 90% (`0xE6141B2D`) | `GlassCard` fill in dark |
| `glassBorder` | `#FFFFFF` at 8% | `GlassCard`/bottom-nav border in dark |
| `glassHighlight` | `#FFFFFF` at 4% | (defined, never referenced) |
| `shimmerBase` / `shimmerHighlight` | `#1C2538` / `#2A3450` | Skeleton colours (defined, never referenced: no skeletons exist) |
| `scrim` | `#000000` at 80% | `ColorScheme.scrim` |

Data-viz and status scales (also `app_colors.dart`):

| Scale | Values |
|---|---|
| Health (`healthColor(score)`) | 80-100 `#4ADE80`; 60-79 `#86EFAC`; 40-59 `#FBBF24`; 20-39 `#FB923C`; 0-19 `#F87171` |
| Tier (`tierColor(tier)`, label `T1..T4`) | T1 gold `#FBBF24`; T2 silver `#A0A3B5`; T3 bronze `#CD7F32`; T4 default `#6B6F82` |
| Social/channel brand colours | `linkedin #0A66C2`, `twitter #1DA1F2`, `instagram #E4405F`, `whatsapp #25D366`, `facebook #1877F2`, `email #7C74FF` |
| Channel palette in `communication_service.dart` (separate, 8 channels) | phone `#4ADE80`, sms `#5EC6D4`, email `#7C74FF`, whatsapp `#25D366`, linkedin `#0A66C2`, twitter `#1DA1F2`, instagram `#E4405F`, telegram `#0088CC` |
| Chart series (no dedicated tokens; as used) | donut: trueFan `#4ADE80`, active `#FBBF24`, acquaintance `#FB923C`, stranger `#F87171` (the health scale); funnel bars: stranger `textTertiary`, acquaintance `secondary`, active `primary`, supporter `primary`, trueFan `tertiary`; line: gradient `primary` to `secondary`, area fill `primary` 20% to 1% |

Accent choices offered in Settings (six, `accentColorProvider` in `lib/core/providers/providers.dart`): `#7C74FF` (index 0), `#4ADE80` (1), `#E8789A` (2), `#FBBF24` (3), `#5EC6D4` (4), `#F87171` (5).

### Colour (light) - literals inside `lib/app/theme/app_theme.dart`

Light mode is derived, not a first-class palette; values are inline literals, not tokens.

| `ColorScheme` slot | Light value |
|---|---|
| `scaffoldBackgroundColor`, `surfaceContainerLow` | `#F8F9FD` |
| `surface`, `surfaceContainer` | `#F0F2F8` |
| `surfaceContainerHigh` | `#E8EAF0` |
| `surfaceContainerHighest` | `#E0E2E8` |
| `surfaceContainerLowest` | `#FFFFFF` |
| `onSurface` / body text | `#101218` |
| `onSurfaceVariant` | `#40424A` |
| `outline` | `#D0D2D8` |
| `outlineVariant` | `#E0E2E8` |
| `inverseSurface` / `onInverseSurface` | `#2F3033` / `#F1F0F4` |
| hint text | `#707278` |
| Switch thumb off / track off | `#9D9DA5` / `#E0E0E0` |
| Snackbar background (light) | `#323232` |
| Scrollbar thumb | `#C4C6D0` |
| `GradientBackground` | light: `#FFFFFF` to `#F2F4F9`; dark: `colorScheme.surface` (`#141B2D`) to `#0D1120` top-to-bottom |
| `primaryContainer` | accent at 15% (dark) / 10% (light); same pattern for secondary/error containers |

### Typography - `lib/app/theme/app_typography.dart`

Families: **Space Grotesk** (display, headline, stat) and **Inter** (title, body, label, sectionHeader), both fetched at runtime via `google_fonts ^6.2.1`; `pubspec.yaml` declares no `fonts:` or `assets:`, so nothing is bundled. Numerals use the default proportional figures (no `FontFeature.tabularFigures`). Weights in use: 400, 500, 600, 700 (+ ad-hoc `w900` on the splash wordmark and `FontWeight.bold` in places). Line heights are unitless multipliers.

| Style | Family | Size | Weight | Letter spacing | Height | Baked colour |
|---|---|---|---|---|---|---|
| `displayLarge` | Space Grotesk | 40 | 700 | -1.2 | 1.10 | none |
| `displayMedium` | Space Grotesk | 32 | 700 | -0.8 | 1.15 | none |
| `displaySmall` | Space Grotesk | 28 | 600 | -0.6 | 1.20 | none |
| `headlineLarge` | Space Grotesk | 24 | 600 | -0.4 | 1.25 | none |
| `headlineMedium` | Space Grotesk | 20 | 600 | -0.2 | 1.30 | none |
| `headlineSmall` | Space Grotesk | 18 | 600 | -0.1 | 1.35 | none |
| `titleLarge` | Inter | 18 | 600 | 0 | 1.35 | none |
| `titleMedium` | Inter | 16 | 600 | 0 | 1.40 | none |
| `titleSmall` | Inter | 14 | 600 | 0.1 | 1.40 | none |
| `bodyLarge` | Inter | 16 | 400 | 0 | 1.50 | none |
| `bodyMedium` | Inter | 14 | 400 | 0 | 1.50 | `textSecondary` |
| `bodySmall` | Inter | 12 | 400 | 0.1 | 1.50 | `textSecondary` |
| `labelLarge` | Inter | 14 | 500 | 0.1 | 1.40 | none |
| `labelMedium` | Inter | 12 | 500 | 0.2 | 1.40 | `textSecondary` |
| `labelSmall` | Inter | 10 | 500 | 0.3 | 1.40 | `textTertiary` |
| `sectionHeader` (uppercase eyebrow) | Inter | 11 | 600 | 1.2 | 1.40 | `textTertiary` |
| `statLarge` | Space Grotesk | 36 | 700 | -1.0 | 1.10 | none |
| `statMedium` | Space Grotesk | 24 | 700 | -0.5 | 1.20 | none |
| `statSmall` | Space Grotesk | 18 | 600 | -0.3 | 1.30 | none |

`AppTypography.textTheme` maps the 15 Material roles; `AppTheme` then calls `.apply(bodyColor, displayColor)` with `textPrimary` (dark) or `#101218` (light), which re-colours only styles read via `Theme.of(context).textTheme`. Screens overwhelmingly read the static `AppTypography.*` directly, so the baked dark-palette colours (`textSecondary`/`textTertiary`) survive in light mode.

### Spacing, sizes, radius - `lib/app/theme/app_dimensions.dart`

| Group | Tokens (dp) |
|---|---|
| Spacing | `s2` 2, `s4` 4, `s6` 6, `s8` 8, `s10` 10, `s12` 12, `s16` 16, `s20` 20, `s24` 24, `s32` 32, `s40` 40, `s48` 48, `s56` 56, `s64` 64, `s80` 80 |
| Screen padding | `screenPaddingH` 20, `screenPaddingV` 16 (bottom padding of scrolling screens is a literal 100 to clear the floating nav) |
| Radius | `radiusXs` 6 (never referenced), `radiusSm` 8, `radiusMd` 12 (inputs, buttons, snackbar), `radiusLg` 16 (cards), `radiusXl` 20 (sheets, dialogs), `radiusPill` 24 (chips, nav, badges), `radiusCircle` 999 |
| Avatar | `avatarSm` 32, `avatarMd` 40, `avatarLg` 56, `avatarXl` 80, `avatarHero` 100 (`avatarSm`, `avatarXl`, `avatarHero` never referenced) |
| Icon | `iconSm` 16, `iconMd` 20, `iconLg` 24, `iconXl` 32 (never referenced) |
| Controls | `buttonHeight` 48, `buttonHeightSm` 36, `inputHeight` 48 (never referenced), `healthRingWidth` 2.5, `healthRingWidthLg` 3.0 |
| Nav | `bottomNavHeight` 64, `bottomNavPaddingBottom` 8 (never referenced; the nav uses a literal 12) |
| Card | `cardBorderWidth` 1 |
| Blur | `blurSigma` 12, `blurSigmaLight` 8 (never referenced) |

Ad-hoc literals that bypass the scale: handle bars (`width: 40, height: 4, radius 2`, five copies), progress bars (`height: 12`, radius 6), 44px segmented toggle, 36px filter-chip row, 32px colour dots, 44px social icon tiles, 56px quick-action tiles, 80px capture button.

### Shadows, elevation, borders

- Elevation: `0` for cards (`CardThemeData.elevation: 0`), AppBar (`elevation: 0`, `scrolledUnderElevation: 0`), buttons; `surfaceTintColor: transparent` on dialogs and sheets. No elevation or shadow tokens. Only shadow in the codebase: splash logo glow (see Design language).
- Borders: 1px `surfaceBorder`-style hairlines on cards, inputs (`outline`), chips, nav. Focus: primary at 1.5px. Error: `AppColors.error` 1px. Tinted badges use background alpha 0.10-0.15 and border alpha 0.20-0.30 of the semantic colour (`TierBadge` 0.15/0.30; `_StatusChip` 0.10/0.30; channel chips 0.12/0.30 enabled, 0.05/0.10 disabled with 0.35 opacity).
- Tint-alpha ladder used throughout: 0.05, 0.10, 0.15, 0.20, 0.30 (no tokens).

### Motion

No motion tokens; durations and curves are inline. Package: `flutter_animate ^4.5.2` (6 files).

| Where | Spec |
|---|---|
| Splash (`splash_screen.dart`) | logo scale 800 ms `Curves.easeOutBack`, then shimmer (delay 800 ms, 1500 ms, `Colors.white24`); wordmark fadeIn delay 400 ms, 800 ms + slideY 0.2 to 0; tagline fadeIn delay 800 ms, 800 ms; spinner fadeIn delay 1200 ms; auto-navigates to `/home` after a fixed 2500 ms timer |
| Onboarding (`onboarding_screen.dart`) | logo fade 600 ms + scale delay 200 ms; staggered fades with delays 400, 600, 800, 1000, 1200, 1400, 1600 ms (200 ms step); value props slideX 0.1; CTA slideY 0.5 |
| Contact detail | avatar ring scale 400 ms `easeOutBack`; interaction tiles `.fade().slideY(begin: 0.1)` |
| List members, search chips | `.fade().slideX(begin: 0.02)` / `slideX(begin: 0.05)` |
| Analytics funnel bars | looping `.shimmer(duration: 2.seconds, white at 10%)` |
| Bottom nav active dot | `AnimatedContainer` 200 ms, 0 to 4 px |
| Channel chip disabled state | `AnimatedOpacity` 200 ms |
| Route transitions | tab routes use `NoTransitionPage` (instant); others use platform defaults |
| Reduced motion | not handled anywhere (no `MediaQuery.disableAnimationsOf`, no `Animate.restartOnHotReload`-style gating) |

flutter_animate defaults (300 ms, linear) apply wherever `.fade()`/`.slideY()` omit duration; those are package defaults, not set in the repo.

### Breakpoints and density

No breakpoints and no responsive layout. Phone portrait only by design (web manifest `"orientation": "portrait-primary"`), though `ios/Runner/Info.plist` still allows landscape and iPad orientations and Android is unlocked. One density (comfortable); `ListTile(dense: true)` is used only in `_InfoRow`. `MediaQuery` is used twice (keyboard inset, bottom safe-area), `LayoutBuilder` twice (camera scaling). Seven `SafeArea` uses.

### Measured contrast (WCAG 2.x, computed from the token hex values)

| Pair | Ratio | Verdict |
|---|---|---|
| `textPrimary` on `surface` (dark) | 15.13 | pass |
| `textSecondary` on `surface` (dark) | 6.86 | pass |
| `textTertiary` on `surface` (dark) | 3.45 | fails 4.5 (used for timestamps, section headers, inactive nav labels, 10 px captions) |
| `textTertiary` on `background` (dark) | 3.85 | fails 4.5 |
| `textDisabled` on `surface` | 2.08 | fails (unused) |
| `primary` on `surface` / `background` (dark) | 4.74 / 5.29 | pass (links, active nav) |
| white on `primary` (primary button, active tab) | 3.62 | fails 4.5 for 14 px labels; passes 3:1 only for large text |
| white on `success` snackbar (`#4ADE80`) | 1.74 | fails badly (`main.dart` back-online snackbar) |
| white on `warning` snackbar (`#FBBF24`) | 1.67 | fails badly (offline snackbar) |
| white on `secondary` / `error` | 2.00 / 2.77 | fails (button on a teal/red accent) |
| inactive nav `textTertiary` on nav pill | 3.49 | fails |
| `Colors.black` Twitter/X icon tile on dark surface | 1.22 | effectively invisible (`contact_detail_screen.dart` `_SocialIcon`) |
| Light: `tierGold` / `success` text on light surface | 1.49 / 1.56 | fails (tier badge, positive delta in light mode) |
| Light: baked `textSecondary` (`#A0A3B5`) on `#F0F2F8` | 2.23 | fails (static `AppTypography.bodySmall` etc. in light mode) |
| Light: `primary` on `#F8F9FD` | 3.44 | fails 4.5 for text links |

## Theming mechanism

- **Framework**: Flutter Material 3 (`useMaterial3: true`). `AppTheme.dark(Color accent)` and `AppTheme.light(Color accent)` call one private `_buildTheme(Brightness, Color primaryColor)` that builds a full `ColorScheme` and component themes (AppBar transparent centred, Card, Elevated/Text/Outlined buttons, InputDecoration, BottomSheet, Dialog, Chip, Divider, Switch, SnackBar, Scrollbar). `main.dart` passes both to `MaterialApp.router(theme:, darkTheme:, themeMode:)`.
- **Switching**: Riverpod `StateProvider`s in `lib/core/providers/providers.dart`: `themeModeProvider` (default `ThemeMode.dark`), `accentColorIndexProvider` (0-5) and derived `accentColorProvider`. Settings has a "Dark Mode" switch (only dark/light; `ThemeMode.system` is never offered) and six colour dots (`_ColorDot`, 32 px). The dot-to-index mapping is non-sequential (dots call indices 0, 4, 2, 3, 1, 5). Neither setting is persisted: they are in-memory only, `SharedPreferences` is used only for API URL and the sync queue, so theme and accent reset on every cold start.
- **Accent propagation**: `colorScheme.primary` is the accent and is read via `Theme.of(context).colorScheme.primary` in 39 places; 42 other places hard-wire `AppColors.primary` and so ignore the accent; `findings.md` records the accent-sync fix as "Fixed" (2026-03-03) but the 42 direct uses remain.
- **Dark-lock leakage**: 149 reads of `AppColors.surface|surfaceVariant|surfaceBorder|textPrimary|textSecondary|textTertiary|background` in `lib/features/` ignore brightness, so light mode renders dark panels inside light pages in many screens (bottom nav pill, `ConnectedAccountsScreen` background, filter chips, sheets). `GlassCard` and `GradientBackground` are the only widgets that branch on brightness.
- **No** CSS variables, Tailwind config, `next-themes` or `data-theme` anywhere; `backend/src/app/globals.css` is the create-next-app default (`--background/--foreground` `#ffffff`/`#171717`, dark via `prefers-color-scheme` `#0a0a0a`/`#ededed`, Arial body font) and is unrelated to the product look.
- **Native shells**: Android `values/styles.xml` (light) and `values-night/styles.xml` (black) launch themes are Flutter defaults with a white `launch_background.xml`; no native dark-brand splash.

## Component inventory

Generality: 1 = domain-specific, 5 = needed in nearly every app. "Priv" = private widget (`_Name`) inside a screen file. Deps: `phosphor` = `phosphor_flutter ^2.1.0`, `animate` = `flutter_animate ^4.5.2`, `fl_chart ^0.70.2`, `riverpod` = `flutter_riverpod ^2.6.1`, `go_router ^14.8.1`. No component has tests and none sets `Semantics` (the whole app has 1 `tooltip:` and 0 `Semantics`).

| Component | Path | Props / variants | States | Accessibility | Deps | Gen. |
|---|---|---|---|---|---|---|
| `GlassCard` | `lib/core/widgets/glass_card.dart` | `child`, `padding` (16), `margin`, `borderRadius` (16), `onTap`, `backgroundColor`, `borderColor`, `enableBlur` (true), `blurSigma` (12), `width`, `height` | dark: glass 90% fill + 8% border; light: `colorScheme.surface` + `outline`; tap = `GestureDetector` with no pressed state | none (no ripple, no semantics, not focusable) | `dart:ui` | 4 |
| `GradientBackground` | `lib/core/widgets/gradient_background.dart` | `child` | dark/light vertical gradient | n/a | none | 3 |
| `HealthRing` | `lib/core/widgets/health_ring.dart` | `score` 0-100, `child` (avatar), `size` (46), `strokeWidth` (2.5), `showBackground` | arc from 12 o'clock, colour by 5 bands, round caps, not animated | colour-only meaning, no label | `CustomPainter` | 3 |
| `TierBadge` | `lib/core/widgets/tier_badge.dart` | `tier` 1-4, `compact` | pill tinted bg 15% + border 30%, text `T1..T4` | colour + text | none | 3 |
| `AppBottomNav` | `lib/core/widgets/app_bottom_nav.dart` | `currentIndex`, `onTap`; 5 fixed items (Home, Contacts, centre Scan "+", Lists, Settings) | floating frosted pill 64 high, margin 20/0/20/12, blur 12, surface 90%; active = accent icon + label + 4 px dot (200 ms); centre = 44 px accent circle | `GestureDetector` only, no `Semantics`, no tooltip, nav pill ignores light theme | `phosphor` | 4 |
| `AppShell` | `lib/app/app_shell.dart` | `child` | `Scaffold(extendBody: true)` + nav; index derived from route prefix | n/a | `go_router` | 4 |
| `Theme-level Material components` | `lib/app/theme/app_theme.dart` | ElevatedButton (full width x 48, radius 12, w600 label), OutlinedButton (accent border, full width x 48), TextButton, filled `InputDecoration` (radius 12, focus 1.5 accent), BottomSheet (top radius 20), Dialog (radius 20), Chip (pill), Switch, floating SnackBar (radius 12), thin Scrollbar | enabled/focused/error | default Material | Material 3 | 5 |
| `_StatCard` (Priv) | `lib/features/dashboard/presentation/dashboard_screen.dart` | `label`, `value`, `icon`, `subtitle`, `change`, `changePositive`, `onPressed` | `'...'` while loading; delta chip green/red | none | `phosphor` | 5 |
| `_NetworkDonutChart` + `_LegendItem` (Priv) | same | `avgScore`, `stats` map; donut radius 16, centre radius 50, section gap 2, centre label avg + "AVG SCORE" | loading spinner; zero values clamped to 1 | none | `fl_chart` | 3 |
| `_EventRow`, `_SuggestionRow` (Priv) | same | icon tile 36, title/subtitle, caret; or `HealthRing` avatar + "Reach Out" pill | n/a | none | `phosphor` | 3 |
| `_SyncButton` (Priv) | same | pill button, spinner while syncing | idle / syncing (disabled) | none | riverpod | 4 |
| `_NotificationsSheet`, `_NotificationTile` (Priv) | same | handle bar, title + Close, tiles (icon circle, title, time, subtitle); content is hard-coded | static | none; `Expanded` inside a `mainAxisSize.min` Column is a layout hazard | none | 3 |
| `_HealthTrendChart` (Priv) | `lib/features/analytics/presentation/analytics_screen.dart` | LineChart, curved, gradient stroke 3 px, area gradient 20% to 1%, horizontal grid lines at 8% white, left `%` labels, bottom date labels | hard-coded 5 data points and Feb dates | none | `fl_chart` | 4 |
| `_PipelineVisualization` (Priv) | same | rows: 100 px label, 12 px track + gradient fill (factor clamped 0.05-1), looping shimmer, count | min bar 5% | none | `animate` | 3 |
| `_StatGridCard` (Priv) | same | `title`, `value`, `trend` (green if starts with "+", else red), `icon`, `color` | static trend strings | none | `phosphor` | 4 |
| `_SummaryStat` (Priv) | `lib/features/lists/presentation/list_detail_screen.dart` | `label`, `value` in a half-opacity `surfaceVariant` `GlassCard` | n/a | none | none | 4 |
| `_ContactRow` / `_MemberRow` / search result row (Priv x3) | `contacts_screen.dart`, `list_detail_screen.dart`, `search_screen.dart` | `HealthRing`+initials avatar, name, role, platform dots (6 px) or tier badge, caret | default | whole card tappable via `GestureDetector`, no semantics | `phosphor`, `animate` | 4 |
| `_FilterChip` (Priv x2) | `contacts_screen.dart`, `search_screen.dart` | label, `isActive`, `onTap`; active = `primaryContainer` bg + accent text/border | active/inactive (bug: 2 of 4 chips never show active) | none | none | 4 |
| `_TabButton` + pill container (Priv) | `lists_screen.dart` | 44 px pill track, active segment accent fill | active/inactive | none | none | 4 |
| `_ListCard` (Priv) | same | emoji (28 px), name, "N contacts", sparkle for smart lists; 2-col grid, aspect 1.1 | count `...` while loading | emoji only icon | none | 3 |
| `_QuickActionButton` (Priv) | `contact_detail_screen.dart` | 56 px square tile, icon, caption; `isPrimary` fills accent | default | `InkWell`, no semantics | `phosphor` | 4 |
| `_InfoRow` (Priv) | same | dense `ListTile` icon + label + value + `onTap` (mailto/tel) | n/a | `ListTile` semantics | `url_launcher` | 5 |
| `_SocialIcon`, `_StatusChip`, `_InsightCard`, `_InteractionTile` (Priv) | same | 44 px social tile (active = brand tint), pill chip, glass insight card, timeline row with icon tile + date + summary | active/inactive; tile fades in | colour + icon only | `animate`, `phosphor` | 3 |
| AI Snapshot card (inline in `_InsightsTabContent`) | same, lines 665-700 | primary 5% fill, primary 15% border, `MarkdownBody` styled with tokens; empty prompt copy | has points / empty | none; labelled "AI SNAPSHOT" with sparkle (satisfies the AI-transparency rule) | `flutter_markdown ^0.7.7+1` | 4 |
| `SectionHeader` (public) | `contact_detail_screen.dart` (plus `_SectionHeader` copy in `search_screen.dart`, raw `AppTypography.sectionHeader` text in 15 other places) | uppercase eyebrow | n/a | not marked as a heading | none | 5 |
| `_SliverTabHeaderDelegate` (Priv) | `contact_detail_screen.dart` | pinned `TabBar` at 90% background | pinned | `TabBar` semantics | none | 4 |
| `InteractionLogDialog` + `_TypeChip` (public sheet) | same | channel `FilterChip` row (Meeting/Call/Email/LinkedIn), 4-line notes field, full-width Save, keyboard-inset spacer | default | none | riverpod | 3 |
| `ChannelPickerSheet` + `_ChannelChip` | `lib/features/communication/presentation/channel_picker_sheet.dart` | contact + `CommunicationService`; available chips tinted with brand colour, "Not available" greyed (35% opacity) group, empty warning | available/disabled/empty | none | `phosphor`, `dart:ui` | 3 |
| `RuleEditorSheet` (+ `_LogicToggle`, `_RuleRow`, `_Dropdown<T>`) | `lib/features/lists/presentation/rule_editor_sheet.dart` | `DraggableScrollableSheet` 0.4-0.9, AND/OR pill, rows of field + operator dropdowns + value, add/remove (min 1 row) | value hidden for "is empty/is not empty" | no labels on dropdowns | none | 4 |
| `ListMemberPickerSheet` | `lib/features/lists/presentation/list_member_picker_sheet.dart` | 0.5-0.9 sheet, search, checkbox list, Done | loading/empty/selected | `ListTile` + `Checkbox` | riverpod | 4 |
| Scan frame (`_buildGuideLines`, `_ActionButton`, capture button) | `lib/features/scanner/presentation/scanner_screen.dart` | 1.6:1 card frame with 4 corner brackets (30 px, 4 px, accent), Gallery / white 80 px shutter / QR Code row, processing scrim 54% black | camera not ready spinner; processing | none | `camera`, `image_picker` | 3 |
| QR overlay painter + result dialog | `lib/features/scanner/presentation/qr_scanner_screen.dart` | 70% square with rounded-cap corner strokes, torch toggle (warning colour when on), result `AlertDialog` (Scan Again / primary action) | scanned lock | none | `mobile_scanner ^7.2.0` | 3 |
| Review field rows | `lib/features/scanner/presentation/scan_review_screen.dart` | uppercase label + `TextField` + confidence icon (check green / warning amber, threshold 0.6); focus border amber when low | low-confidence styling (confidence values are hard-coded 0.4-0.95) | colour + icon | `image_picker` | 3 |
| `_AccountRow`, `_ToggleRow`, `_DataActionRow`, `_ColorDot` (Priv) | `settings_screen.dart` | provider row with status dot + "Connect" outlined button / "Active"; title+subtitle+Switch; 40 px tinted icon tile + title/subtitle + caret; 32 px accent dot with ring when active | connected/disconnected | `InkWell` rows, dots are `GestureDetector` | `phosphor` | 5 |
| `_AccountCard`, `_AddAccountSheet` (Priv) | `connected_accounts_screen.dart` | account card with sync + delete icon buttons, provider list sheet | loading/error (red text) | `IconButton`s without tooltips | `google_sign_in ^7.2.0` | 3 |
| Splash logo tile, `_ValuePropCard` (Priv) | `splash_screen.dart`, `onboarding_screen.dart` | gradient tile + wordmark; icon tile + title + description | animated entrance | none | `animate` | 3 |

## Layouts and page templates

There is no auth screen, billing, admin, public landing or marketing page. The sign-in affordances are a Google "Connect" row and an "Import Contacts & Connect" button in Settings; the onboarding "Sign In" `TextButton` has an empty handler and `/onboarding` is never navigated to (splash goes straight to `/home`). `backend/src/app/page.tsx` is the unmodified create-next-app starter ("To get started, edit the page.tsx file."), `layout.tsx` metadata still says "Create Next App".

| Template | Path | Structure |
|---|---|---|
| App shell (mobile, bottom nav) | `lib/app/app_shell.dart`, `lib/app/router.dart` | `GoRouter` `ShellRoute`; 5 tab routes with `NoTransitionPage`; floating frosted nav over content (`extendBody`), every scroller pads 100 dp at the bottom to clear it |
| Splash | `lib/features/onboarding/presentation/splash_screen.dart` | centred logo tile, wordmark `ROLODEX AI` (letter-spacing 8, w900), tagline, spinner; 2.5 s timer |
| Onboarding / welcome | `onboarding_screen.dart` | logo, wordmark, tagline, 3 value-prop cards, full-width "Get Started", "Already have an account? Sign In" link |
| Dashboard | `lib/features/dashboard/presentation/dashboard_screen.dart` | greeting header (avatar initials, time-aware greeting, 4 icon actions: sync, search, add, bell) / 2-up stat cards / network-health donut + legend card / today's events card / daily outreach card; `CustomScrollView` of slivers |
| List page | `contacts_screen.dart` | title + 3 icon actions / read-only search field that opens `/search` / horizontal chip row / lazy `ListView.separated` of glass rows |
| Detail page with hero + tabs | `contact_detail_screen.dart` | `SliverAppBar` expanded 240 with gradient banner, ringed avatar, name, "title at company" / 2 quick actions / pinned 3-tab `TabBar` (Overview, Interactions, Insights) in `SliverFillRemaining` |
| Create/edit form | `contact_form_screen.dart` | AppBar with close X + Save (spinner replaces Save while busy), avatar placeholder (non-functional camera tile), 7 uppercase-labelled fields, destructive outlined Delete when editing |
| Scan flow | `scanner_screen.dart` -> `scan_review_screen.dart`; `qr_scanner_screen.dart` | camera with guide frame + gallery/shutter/QR controls; review form with card thumbnail(s), "Add Back of Card", per-field confidence, AI-enrichment switch, Save |
| Icon-card grid + detail | `lists_screen.dart`, `list_detail_screen.dart` | segmented "My Lists / Smart Lists", 2-col grid; detail has 3 summary stats then member rows; add-members and rule-editor bottom sheets |
| Full-screen search | `search_screen.dart` | back + autofocus field; empty state shows AI suggestions, recent searches, quick filters; results list |
| Analytics ("Network Intelligence") | `analytics_screen.dart` | funnel bars / line-area trend chart / 2x2 stat grid |
| Settings | `settings_screen.dart` (916 lines), `connected_accounts_screen.dart` | profile card / Visual Interface (dark switch + accent dots) / Connected Intelligence (5 providers) / Cloud Sync & Backup (online dot, last synced, pending chip, import, batch enrich, Notion mirror, push to cloud, backend URL, sign out) / Data & Export (CSV, vCard, import CSV) |
| Error / empty / loading | inline per screen | loading = `CircularProgressIndicator` (18 uses, no skeletons); error = centred raw `Error: $e` text; empty = icon 48 + title + hint (4 copies) |

## UX patterns

**Interaction rules observed.**
- Offline-first feedback: a global `rootScaffoldMessengerKey` snackbar fires on connectivity change ("You are offline. Changes saved locally." amber; "Back online! Syncing N changes..." green; Settings shows an ONLINE/OFFLINE dot, "Last synced: Xm ago" and a "N changes waiting to sync" amber chip). Writes go to local Drift first and stream to the UI; there is no separate optimistic-update layer.
- Toasts: 97 `SnackBar(` call sites, floating, radius 12, theme background `surfaceVariant`; ~34 strings carry an emoji (checkmark, cross, hourglass, lightning as state markers in toasts, plus the smart-list icons); no action buttons, no queueing or replacement (`hideCurrentSnackBar`/`clearSnackBars` are never called, so rapid taps stack toasts).
- Destructive confirmation: `AlertDialog` titled "Delete Contact" with Cancel and a red "Delete" text button in three places (detail sheet, edit form, disconnect account); the detail-sheet flow then pops twice with `Navigator.pop`. No undo.
- Forms: uppercase label above a filled field (not floating labels), `TextFormField` with a single validator ("Name is required") run on Save only, `keyboardType` set per field, AppBar Save that swaps to a spinner while saving. Missing: `textInputAction`, autofill hints, focus traversal (0 uses), inline validation for email/phone/URL, unsaved-changes guard, date picker (birthday is free text with hint "MM/DD or YYYY-MM-DD").
- Loading: spinner only; the `shimmer` package and `shimmerBase/Highlight` tokens exist but are unused; no skeletons.
- Search: tap the read-only field on Contacts to open a full-screen autofocus search; results are an in-memory filter over a Drift stream, no debounce; "Recent searches" and "AI suggestions" are hard-coded and the suggestion chips have empty `onTap`.
- Progressive disclosure: bottom sheets for actions (Get in touch, Log, More, Add members, Rules, Notifications, Connect account), `DraggableScrollableSheet` for tall sheets, drag-handle bar on each.
- Smart-list authoring: rule builder with AND/OR, field/operator dropdowns; name + single emoji prompted in a dialog.
- Navigation: tab switches are instant; 33 `context.go/push/pop` (go_router) calls are mixed with 36 raw `Navigator.pop` and 3 `Navigator.push` calls (scanner, connected accounts, sheets, dialogs), which bypasses the router.
- Greeting is time-aware: "Good Morning" before 12:00, "Good Afternoon" before 17:00, else "Good Evening".

**Mobile patterns.** Bottom nav with centre action, thumb-zone controls, modal bottom sheets, pinned sliver tab bar, `adjustResize` soft input mode, 100 dp scroll padding under the nav. Touch targets: `IconButton` (48), buttons 48, but filter chips render ~30 px tall, accent dots 32, social tiles 44, platform dots 6 (decorative), tab toggle segments ~36.

**Accessibility measures.** Effectively none beyond Material defaults: 0 `Semantics`, 1 `tooltip`, 18 `GestureDetector` taps vs 2 `InkWell`; status is colour-only in the health ring, platform dots and connected dots; fixed-height rows (36, 44, 64) will clip at large text scales; no reduced-motion; contrast failures listed above.

**Performance.** `GlassCard` defaults to `enableBlur: true`, and `_ContactRow` (one per contact in a 10k-contact `ListView`) wraps every row in `ClipRRect` + `BackdropFilter` (sigma 12), the single most expensive default in the app and at odds with the "list render under 500 ms" invariant; lists are lazy (`ListView.separated`, `ListView.builder`). Fonts load over the network at runtime (no bundled font assets), contradicting "offline-first" on first launch. `cached_network_image` is a dependency but never imported, avatars are always initials (the `profilePhotoUrl` field is not rendered).

## Content and copy

- **Voice**: confident, friendly, a little promotional on onboarding/settings, plain and terse in toasts. Second person ("Your Network, Supercharged.", "Tap any contact to generate AI Talking Points.").
- **Casing**: screen titles Title Case; section eyebrows and form labels ALL CAPS; buttons Title Case ("Save Contact", "Get Started", "Connect New Account"), with exceptions ("Sign Out of Cloud"); stat labels ALL CAPS in the dashboard and Title Case in analytics ("Tier 1 Alpha", "Total Connects", "Reachout Rec.").
- **Terminology drift** (the same idea has several names): contacts / connects / people / nodes; Reach Out / Get in touch / Reach out to X / Reachout Rec. / Daily Outreach; Sync All / Sync All Contacts / Cloud Sync / Mirror to Notion / Push Local Contacts to Cloud; enrich / enrichment / AI Snapshot / Talking Points / Insights; Tier T1-T4 vs "Tier 1 Alpha"; fan stage raw enum `trueFan` is uppercased to "TRUEFAN" in `_StatusChip` while the dashboard says "True Fans".
- **Empty states**: "No contacts found" + "Tap the + icon to add your first contact manually"; "No lists created" + "Organize your network into custom groups"; "No results found"; "No contacts in this list"; "No interactions logged yet"; "No suggestions yet"; field placeholders "No title/No company/No industry/No email/No phone", "Unknown Location".
- **Errors**: raw exception interpolation `Error: $e` / `Failed to ...: $e` / `Export failed: $e` in 15+ places; friendlier copy exists only in `device_contacts_service.dart` ("Permission denied. Go to Settings > Apps > Rolo > Permissions and enable Contacts."). One string literal bug: `'❌ Disconnect failed: \${response.error}'` escapes the interpolation so the user sees the literal text `${response.error}`.
- **Confirmations**: "Are you sure you want to delete this contact?" / "...completely remove this contact? This action cannot be undone." (two variants, the second says "cannot be undone" but offers no undo either way).
- **Microcopy conventions**: ASCII `...` ellipsis in hints and loading placeholders ("Search contacts...", "Syncing...", "..." for a loading stat); arrows as text ("Edit Profile ->" with U+2192, "Get Started" + icon); percent glued to the number ("78%"); "Last synced: 5m ago" relative time then `d/m/yyyy` after 7 days; counts as "N contacts".
- **Permission strings** (`ios/Runner/Info.plist`): camera "Rolodex needs access to the camera to scan business cards."; photos "...import business cards from images."; contacts "...import them into your Rolodex AI database."
- **AI labelling**: AI output sits under "AI SNAPSHOT" with a sparkle icon, sparkle on smart lists and "Daily Outreach"; the empty prompt says "Tap 'Enrich with AI' in the menu above" (the menu is the three-dots sheet). This satisfies the constitution's AI-transparency rule.
- **Hard-coded personal data in UI source**: the dashboard header literal owner name and initials avatar, the default profile name provider and a "Hyper-Premium AI Member" subtitle. A shared system must parametrise these.
- **Banned words / style guide**: none exists. The only written copy rules are in gemini.md (privacy-first, AI transparency, show "last updated").
- **Stubbed/fake content shipped in screens**: analytics trend (5 hard-coded points, Feb dates), "Reachout Rec. 18", "+0" deltas, notifications sheet, recent searches, `ListDetailScreen` default title "Investors", scan-review confidence numbers.

## Localisation

None. English only, Latin script, left-to-right. No `flutter_localizations`, no `l10n.yaml`/ARB files, no `Intl` formatting calls (the `intl ^0.19.0` dependency is never imported), no `locale`/`supportedLocales` on `MaterialApp`. All strings are inline literals across ~16 screen files. Dates: `DateTime.toString().split(' ')[0]` (ISO) for interactions, `lastSyncAt.split('T')[0]` for accounts, `d/m/yyyy` in `_formatTimeAgo`, relative strings in English; number formats: hard-coded "1,000" and "%". Currency: none. Phone placeholder is US-style `+1 234 567 8900`. Birthday input hint accepts "MM/DD" but `todayEventsProvider` parses with `DateTime.parse`, so MM/DD input is silently dropped from "Today's Events". Right-to-left, pluralisation and text expansion are unhandled. Internationalisation mechanism to build: ARB + `intl` with a typed string accessor, plus locale-aware date/number/phone formatters.

## Inconsistencies

Numbered for reference by downstream agents. File paths are under `lib/` unless noted.

1. **Dark-locked tokens vs "light mode supported"**: 149 direct `AppColors.surface/text*` reads and baked text colours in `AppTypography.bodyMedium/bodySmall/labelMedium/labelSmall` leave light mode half-themed (`core/widgets/app_bottom_nav.dart` always dark, `features/settings/presentation/connected_accounts_screen.dart` uses `AppColors.background` and `Colors.red`). Fix: `ThemeExtension` with semantic roles that resolve per brightness; text styles without colour.
2. **Accent colour not honoured**: 42 uses of `AppColors.primary` ignore the user-selected accent; the active tab, rule editor Save, list stats and onboarding all stay violet.
3. **Theme settings not persisted** (`core/providers/providers.dart`): theme mode and accent reset each launch. No `ThemeMode.system` option.
4. **Documented rules vs reality** (gemini.md): AA contrast claim false for `textTertiary` (3.45) and white-on-accent buttons (3.62); "glow only on nav/CTA" untrue (no glow there; glow on splash); "gradients only on CTA/rings" untrue; "one card widget" untrue (roughly a dozen hand-built `Container` cards and tiles); "no ad-hoc font sizes" untrue (10 raw `fontSize`); "Rive" and "Retrofit/Freezed models" listed in the stack but absent from `pubspec.yaml`.
5. **Duplicated components** instead of shared ones: stat card x3, section header x3 (`SectionHeader` public in a screen file, `_SectionHeader`, raw styles), filter chip x2, handle bar x5, contact row x4, empty state x4, initials avatar x6, confirm dialog x3, info/settings row x4, bottom-sheet scaffolds x7 (five hand-drawn drag handles). Only 5 widgets are shared (`core/widgets/`).
6. **Conflicting brand colours**: `contacts_screen.dart` hard-codes LinkedIn `#0077B5` and Instagram `#E1306C`; `AppColors` has `#0A66C2` and `#E4405F`; `communication_service.dart` has a third copy. `_SocialIcon` uses `Colors.black` for X/Twitter (invisible on dark surfaces, 1.22:1).
7. **Hex literals instead of tokens**: `main.dart` snackbars (`0xFF4ADE80`, `0xFFFBBF24`), accent list in `providers.dart` and `settings_screen.dart`, `GradientBackground` `#0D1120`, 30 `Colors.red/black/white/grey/green` uses, 55 `Color(0x..)` literals outside `app_colors.dart`.
8. **Snackbar contrast**: white text on green `#4ADE80` (1.74) and amber `#FBBF24` (1.67) in `main.dart`.
9. **Filter chips broken**: `contacts_screen.dart` sets filter state to `'trueFan'`/`'acquaintance'` but marks active only when the state equals `'True Fan'`/`'Acquaintance'`, so those chips never light up; the filter also leaks into the search screen because both use `filteredContactsProvider`.
10. **Initials/name crashes**: `name.split(' ').map((w) => w[0])` (contacts, dashboard, detail) throws on double spaces or empty names; `name[0]`, `c.fullName[0]` in list detail, search, picker throw on empty names.
11. **Navigation inconsistencies**: orphan `/onboarding` route; mixed `Navigator` and `go_router`; `ScanReviewScreen` pushed with `Navigator.push` then closed with `context.pop()`; `ListDetailScreen` default title "Investors" if `extra` is missing; bottom-nav centre uses a "+" icon labelled "Scan" while the same "+" in headers means "add contact".
12. **Bottom nav vs shell**: nav only tints primary for active, labels 10 px at 3.49:1 contrast, no semantics, `GestureDetector` instead of `InkWell`/`NavigationBar`.
13. **Theme footgun**: `ElevatedButton`/`OutlinedButton` theme sets `minimumSize` width to `double.infinity`, forcing local overrides (`Size(0, 32)` in settings) and risking unbounded-width errors inside rows/dialog actions.
14. **Brand shell unbranded**: Flutter default launcher icons, white launch screens, `#0175C2` PWA colours, "A new Flutter project." descriptions, three spellings of the product name, two taglines, two different logo glyphs (`auto_awesome` vs `rocketLaunch`), backend page and metadata are create-next-app defaults.
15. **Perf default**: `GlassCard.enableBlur` defaults true and is used per list row; fonts fetched at runtime; `blurSigmaLight` unused.
16. **Dead/unused tokens and deps** (never referenced outside the theme files): colours `warningMuted`, `textDisabled`, `glassHighlight`, `shimmerBase`, `shimmerHighlight`, `facebook`, `twitter`, `email`; dimensions `s56`, `s64`, `s80`, `screenPaddingV`, `radiusXs`, `avatarSm`, `avatarXl`, `avatarHero`, `iconXl`, `buttonHeightSm`, `inputHeight`, `healthRingWidthLg`, `bottomNavPaddingBottom`, `blurSigmaLight`; type styles `displayLarge`, `displayMedium`, `statLarge`, `statSmall` (zero uses); unused packages `shimmer`, `cached_network_image`, `emoji_picker_flutter`, `flutter_hooks`, `hooks_riverpod`, `intl`; `getHealthLabel()` ("Thriving/Healthy/Needs Attention/At Risk/Cold") is never shown in UI.
17. **Spacing scale not a 4px grid**: includes 2, 6, 10 and many literal paddings (`EdgeInsets.all(16)`, `12`, `24`, `8`) beside tokens.
18. **Hard-coded/fake data in views**: analytics chart and "18", notifications, recent searches, scan confidence, "+0" deltas; `DashboardScreen` hard-codes the owner's name/initials.
19. **Typography**: `statLarge`/`statSmall`/`displayLarge`/`displayMedium` are defined but never used (stat values use `statMedium` in the dashboard and `headlineMedium` in analytics); no tabular numerals for scores/stats; 10 px (`labelSmall`) used for primary information (nav labels, tab captions, dates).
20. **Error text**: raw exception strings and a mis-escaped interpolation (`'\${response.error}'` in `connected_accounts_screen.dart`) reach users.
21. **No test or visual-regression harness**: no `test/` directory, no golden tests; the only test file is the iOS template `ios/RunnerTests/RunnerTests.swift`.
22. **Layout hazards**: `_NotificationsSheet` puts `Expanded` inside a `mainAxisSize.min` `Column`; `ContactDetailScreen` nests `TabBarView` in `SliverFillRemaining`; `ListView` inside `Expanded` inside sheet with fixed heights; filter chip row fixed at 36 px.
23. **Docs vs code on platform**: PRD-RolodexAI.md specifies a Next.js PWA with Tailwind + shadcn/ui and Airtable; the built product is a Flutter app with no Tailwind/shadcn at all. The PRD's design stack (Tailwind + shadcn/ui, Zustand, TanStack Query) was never built; the actual design system is Flutter-only.

## Module inventory

44 reusable visual units. Scores: reuse 1-5 (usefulness in a different app), maturity 1-5 (battle-testedness; nothing here exceeds 3 because there are no tests), coupling to this repo's domain, effort S/M/L to extract and generalise. Source paths are repo-relative; line-level detail is in Module notes.

| id | category | paths | reuse | maturity | coupling | effort |
|---|---|---|---|---|---|---|
| `design-tokens-dart` | design-tokens-theme | `lib/app/theme/app_colors.dart`<br>`lib/app/theme/app_typography.dart`<br>`lib/app/theme/app_dimensions.dart`<br>`lib/app/theme/theme.dart` | 5 | 3 | low | S |
| `material3-theme-factory` | design-tokens-theme | `lib/app/theme/app_theme.dart` | 5 | 3 | low | S |
| `theme-mode-accent-switcher` | design-tokens-theme | `lib/core/providers/providers.dart`<br>`lib/features/settings/presentation/settings_screen.dart`<br>`lib/main.dart` | 5 | 2 | low | S |
| `glass-card` | ui-component | `lib/core/widgets/glass_card.dart` | 4 | 3 | low | S |
| `gradient-background` | ui-component | `lib/core/widgets/gradient_background.dart` | 3 | 2 | low | S |
| `floating-glass-bottom-nav-shell` | app-shell-desktop-mobile | `lib/core/widgets/app_bottom_nav.dart`<br>`lib/app/app_shell.dart`<br>`lib/app/router.dart` | 4 | 3 | medium | S |
| `score-ring-avatar` | ui-component | `lib/core/widgets/health_ring.dart`<br>`lib/app/theme/app_colors.dart` | 3 | 3 | low | S |
| `status-badge-pill` | ui-component | `lib/core/widgets/tier_badge.dart`<br>`lib/features/contacts/presentation/contact_detail_screen.dart`<br>`lib/features/communication/presentation/channel_picker_sheet.dart` | 4 | 3 | low | S |
| `stat-card` | analytics-reporting | `lib/features/dashboard/presentation/dashboard_screen.dart`<br>`lib/features/analytics/presentation/analytics_screen.dart`<br>`lib/features/lists/presentation/list_detail_screen.dart` | 5 | 2 | low | S |
| `health-donut-chart-legend` | analytics-reporting | `lib/features/dashboard/presentation/dashboard_screen.dart` | 3 | 2 | medium | S |
| `line-area-trend-chart` | analytics-reporting | `lib/features/analytics/presentation/analytics_screen.dart` | 4 | 1 | low | S |
| `funnel-progress-bars` | analytics-reporting | `lib/features/analytics/presentation/analytics_screen.dart` | 3 | 2 | medium | S |
| `section-header-label` | ui-component | `lib/app/theme/app_typography.dart`<br>`lib/features/contacts/presentation/contact_detail_screen.dart`<br>`lib/features/search/presentation/search_screen.dart` | 5 | 3 | low | S |
| `settings-row-kit` | ui-component | `lib/features/settings/presentation/settings_screen.dart`<br>`lib/features/contacts/presentation/contact_detail_screen.dart` | 5 | 3 | low | S |
| `filter-chip-row` | search-filtering | `lib/features/contacts/presentation/contacts_screen.dart`<br>`lib/features/search/presentation/search_screen.dart`<br>`lib/features/contacts/presentation/contact_detail_screen.dart` | 4 | 2 | low | S |
| `segmented-pill-toggle` | ui-component | `lib/features/lists/presentation/lists_screen.dart`<br>`lib/features/lists/presentation/rule_editor_sheet.dart` | 4 | 2 | low | S |
| `glass-bottom-sheet-kit` | ui-component | `lib/features/communication/presentation/channel_picker_sheet.dart`<br>`lib/features/lists/presentation/rule_editor_sheet.dart`<br>`lib/features/lists/presentation/list_member_picker_sheet.dart`<br>`lib/features/contacts/presentation/contact_detail_screen.dart`<br>`lib/features/dashboard/presentation/dashboard_screen.dart`<br>`lib/features/settings/presentation/connected_accounts_screen.dart` | 5 | 2 | low | M |
| `action-channel-picker` | ui-component | `lib/features/communication/presentation/channel_picker_sheet.dart`<br>`lib/features/communication/domain/communication_service.dart` | 3 | 2 | medium | S |
| `entity-list-row-card` | ui-component | `lib/features/contacts/presentation/contacts_screen.dart`<br>`lib/features/lists/presentation/list_detail_screen.dart`<br>`lib/features/dashboard/presentation/dashboard_screen.dart`<br>`lib/features/search/presentation/search_screen.dart` | 4 | 2 | medium | S |
| `initials-avatar` | ui-component | `lib/features/contacts/presentation/contacts_screen.dart`<br>`lib/features/dashboard/presentation/dashboard_screen.dart`<br>`lib/features/contacts/presentation/contact_detail_screen.dart`<br>`lib/features/lists/presentation/list_detail_screen.dart`<br>`lib/features/search/presentation/search_screen.dart`<br>`lib/features/lists/presentation/list_member_picker_sheet.dart` | 5 | 1 | low | S |
| `collapsing-profile-header-tabs` | layout-page-template | `lib/features/contacts/presentation/contact_detail_screen.dart` | 4 | 3 | medium | M |
| `dashboard-home-template` | layout-page-template | `lib/features/dashboard/presentation/dashboard_screen.dart` | 4 | 2 | high | M |
| `settings-page-template` | layout-page-template | `lib/features/settings/presentation/settings_screen.dart`<br>`lib/features/settings/presentation/connected_accounts_screen.dart` | 5 | 2 | medium | M |
| `splash-onboarding-intro` | layout-page-template | `lib/features/onboarding/presentation/splash_screen.dart`<br>`lib/features/onboarding/presentation/onboarding_screen.dart` | 4 | 2 | medium | S |
| `icon-grid-list-page` | layout-page-template | `lib/features/lists/presentation/lists_screen.dart`<br>`lib/features/lists/presentation/list_detail_screen.dart` | 3 | 2 | medium | S |
| `fullscreen-search-screen` | search-filtering | `lib/features/search/presentation/search_screen.dart`<br>`lib/core/providers/providers.dart` | 4 | 2 | medium | S |
| `empty-state` | ui-component | `lib/features/contacts/presentation/contacts_screen.dart`<br>`lib/features/lists/presentation/lists_screen.dart`<br>`lib/features/search/presentation/search_screen.dart`<br>`lib/features/lists/presentation/list_detail_screen.dart` | 5 | 2 | low | S |
| `rule-builder-sheet` | search-filtering | `lib/features/lists/presentation/rule_editor_sheet.dart`<br>`lib/features/lists/domain/smart_list_engine.dart` | 4 | 3 | medium | M |
| `form-screen-pattern` | forms-validation | `lib/features/contacts/presentation/contact_form_screen.dart` | 4 | 2 | medium | S |
| `extracted-field-review-form` | forms-validation | `lib/features/scanner/presentation/scan_review_screen.dart` | 4 | 1 | medium | S |
| `scan-frame-overlay` | ui-component | `lib/features/scanner/presentation/scanner_screen.dart`<br>`lib/features/scanner/presentation/qr_scanner_screen.dart` | 3 | 2 | medium | M |
| `snackbar-feedback-system` | ui-component | `lib/main.dart`<br>`lib/app/theme/app_theme.dart` | 5 | 2 | low | S |
| `destructive-confirm-dialog` | ui-component | `lib/features/contacts/presentation/contact_detail_screen.dart`<br>`lib/features/contacts/presentation/contact_form_screen.dart`<br>`lib/features/settings/presentation/connected_accounts_screen.dart` | 5 | 2 | low | S |
| `offline-sync-status-ui` | ui-component | `lib/features/settings/presentation/settings_screen.dart`<br>`lib/main.dart`<br>`lib/core/providers/providers.dart` | 4 | 3 | medium | S |
| `ai-snapshot-card` | ui-component | `lib/features/contacts/presentation/contact_detail_screen.dart` | 4 | 2 | low | S |
| `interaction-timeline-tile` | ui-component | `lib/features/contacts/presentation/contact_detail_screen.dart` | 3 | 2 | medium | S |
| `brand-channel-palette` | design-tokens-theme | `lib/app/theme/app_colors.dart`<br>`lib/features/communication/domain/communication_service.dart`<br>`lib/features/contacts/presentation/contacts_screen.dart`<br>`lib/features/contacts/presentation/contact_detail_screen.dart` | 3 | 1 | medium | S |
| `score-band-scale` | design-tokens-theme | `lib/app/theme/app_colors.dart`<br>`lib/features/contacts/domain/health_score_calculator.dart` | 3 | 2 | medium | S |
| `icon-conventions-phosphor` | design-tokens-theme | `pubspec.yaml`<br>`lib/app/theme/app_dimensions.dart` | 4 | 3 | low | S |
| `motion-presets` | design-tokens-theme | `lib/features/onboarding/presentation/onboarding_screen.dart`<br>`lib/features/onboarding/presentation/splash_screen.dart`<br>`lib/features/contacts/presentation/contact_detail_screen.dart`<br>`lib/features/lists/presentation/list_detail_screen.dart`<br>`lib/features/search/presentation/search_screen.dart`<br>`lib/features/analytics/presentation/analytics_screen.dart`<br>`lib/core/widgets/app_bottom_nav.dart` | 3 | 1 | low | S |
| `notification-center-sheet` | messaging-notifications | `lib/features/dashboard/presentation/dashboard_screen.dart` | 3 | 1 | low | S |
| `connected-accounts-screen` | third-party-integrations | `lib/features/settings/presentation/connected_accounts_screen.dart`<br>`lib/features/settings/presentation/settings_screen.dart` | 4 | 2 | high | M |
| `design-rules-brief` | design-tokens-theme | `gemini.md` | 4 | 2 | low | S |
| `interaction-log-sheet` | forms-validation | `lib/features/contacts/presentation/contact_detail_screen.dart` | 3 | 2 | medium | S |

## Module notes

Foundry is expected to be stack-agnostic at the token level: treat every token module as a spec to re-emit (JSON source to Dart, CSS variables and Tailwind), and every Flutter widget module as a behavioural/visual spec for a web component plus a Flutter implementation.

### `design-tokens-dart` - Dark-first design tokens (colour, type, spacing, radius, sizes)

Complete, consistently used token set: 4-step navy surface ladder, 1 violet accent + teal/pink secondaries, semantic success/warning/error, 3-step text ramp, 19-style type scale (Space Grotesk headings/stats, Inter UI), 15-step spacing scale, 7 radii, avatar/icon/control sizes. Tokens are Dart constants only; the values are directly portable to a W3C-style JSON token source that can emit Flutter, CSS variables and Tailwind.

- Interface: AppColors.* (const Color), AppColors.healthColor(int)/tierColor(int)/tierLabel(int); AppTypography.* (static TextStyle), AppTypography.textTheme; AppDimensions.s2..s80, radius*, avatar*, icon*, buttonHeight, blurSigma
- External: google_fonts ^6.2.1 (runtime font fetch), Flutter Material
- Evidence: Used in the running app; reviewed in on-device feedback rounds (progress.md Session 6, findings.md 2026-03-03 'User Feedback Resolutions'). No automated tests exist for this unit (repo has no test/ dir). 8 colour and 14 dimension tokens are never referenced outside the theme files.
- To generalise: Move to one JSON token file and generate Dart/CSS/Tailwind; split domain tokens (health, tier, social) out of the core palette; drop baked text colours from body/label styles; add light-mode values as first-class pairs; bundle Inter and Space Grotesk instead of google_fonts runtime fetch; add tabular-numeral variant for stats; add motion and elevation tokens.

### `material3-theme-factory` - Material 3 ThemeData factory with injected accent

AppTheme.dark(accent) / AppTheme.light(accent) build a full ColorScheme plus Card, AppBar, Elevated/Text/Outlined button, InputDecoration, BottomSheet, Dialog, Chip, Divider, Switch, SnackBar and Scrollbar themes from the tokens and one accent colour. Light mode is derived from inline literals and is visibly weaker than dark.

- Interface: AppTheme.dark(Color primary), AppTheme.light(Color primary) -> ThemeData; consumed by MaterialApp.router(theme, darkTheme, themeMode) in lib/main.dart
- External: Flutter Material 3
- Evidence: Used in the running app; reviewed in on-device feedback rounds (progress.md Session 6, findings.md 2026-03-03 'User Feedback Resolutions'). No automated tests exist for this unit (repo has no test/ dir).
- To generalise: Replace inline light literals with token pairs; add TabBarTheme, NavigationBarTheme, ListTileTheme, TooltipTheme, page transitions, FilledButton; remove the infinite-width minimumSize default on Elevated/OutlinedButton; surface semantic colours (success/warning/info, brand) through a ThemeExtension so widgets stop reading AppColors directly.

### `theme-mode-accent-switcher` - Theme mode and accent colour switcher

Riverpod StateProviders for ThemeMode (default dark) and a 6-colour accent palette feed MaterialApp; Settings exposes a dark switch and six 32 px colour dots with an active ring. Not persisted and has no system-theme option; dot order maps to non-sequential indices.

- Interface: themeModeProvider (StateProvider<ThemeMode>), accentColorIndexProvider (int), accentColorProvider (Provider<Color>); UI: _ColorDot, _ToggleRow
- External: flutter_riverpod ^2.6.1
- Evidence: Works on device per findings.md ('Theming [Fixed]'). No automated tests exist for this unit (repo has no test/ dir). Resets on every cold start.
- To generalise: Persist to storage; add ThemeMode.system as a 3-way control; define the accent palette as data (list of named colours) shared by provider and picker; extract the picker as a reusable settings tile; verify every accent keeps 4.5:1 for text.

### `glass-card` - GlassCard

The single card primitive: rounded 16, 1px hairline border, 90% surface fill in dark (surface + outline in light), optional backdrop blur sigma 12, optional onTap. Default padding 16.

- Interface: GlassCard({child, padding, margin, borderRadius, onTap, backgroundColor, borderColor, enableBlur=true, blurSigma, width, height})
- External: dart:ui
- Evidence: Used in the running app; reviewed in on-device feedback rounds (progress.md Session 6, findings.md 2026-03-03 'User Feedback Resolutions'). Used in 10 files (26 call sites). No automated tests exist for this unit (repo has no test/ dir).
- To generalise: Default enableBlur to false (list rows pay a BackdropFilter each); add InkWell ripple, focus and Semantics(button) when onTap is set; read colours from a ThemeExtension; add variants (flat, elevated, tinted/accent, outlined).

### `gradient-background` - GradientBackground

Full-screen vertical gradient wrapper (dark: surface to #0D1120; light: white to #F2F4F9) used under every screen, making the scaffold token background mostly invisible.

- Interface: GradientBackground({child})
- External: none
- Evidence: Used in the running app; reviewed in on-device feedback rounds (progress.md Session 6, findings.md 2026-03-03 'User Feedback Resolutions'). No automated tests exist for this unit (repo has no test/ dir).
- To generalise: Pull gradient stops from tokens; make it optional/page-level via the theme rather than wrapper-per-screen; support accent-tinted halo variant.

### `floating-glass-bottom-nav-shell` - Floating frosted bottom navigation + shell route

5-tab floating pill nav (64 high, blur 12, 90% surface, active accent icon + label + animated dot, raised centre action) on a go_router ShellRoute with NoTransitionPage tab routes and extendBody; route-prefix-based active index. Dark-locked colours and no semantics.

- Interface: AppBottomNav({currentIndex, onTap}), AppShell({child}), appRouter ShellRoute
- External: go_router ^14.8.1, phosphor_flutter ^2.1.0
- Evidence: Used in the running app; reviewed in on-device feedback rounds (progress.md Session 6, findings.md 2026-03-03 'User Feedback Resolutions'). Tabs consistent on all main screens (a stated invariant). No automated tests exist for this unit (repo has no test/ dir).
- To generalise: Drive items from a config list (icon, label, route, optional centre action) instead of 5 hard-coded entries; use InkWell/NavigationBar semantics and tooltips; theme colours for light mode; add responsive rail/sidebar variant for tablet/desktop; centre-action icon/label should match its meaning.

### `score-ring-avatar` - Score ring around avatar

CustomPainter arc (12 o'clock start, round caps, 2.5 px) coloured by 5 score bands around any child, with optional track. Generalises to progress/health/completion ring.

- Interface: HealthRing({score, child, size=46, strokeWidth=2.5, showBackground=true}); AppColors.healthColor(int)
- External: none
- Evidence: Used in the running app; reviewed in on-device feedback rounds (progress.md Session 6, findings.md 2026-03-03 'User Feedback Resolutions'). Repaint guarded by score/stroke. No automated tests exist for this unit (repo has no test/ dir).
- To generalise: Rename to ProgressRing; pass a colour/band resolver instead of hard-wired health bands; add an implicit animation to the sweep and a Semantics label ('Health 72 of 100').

### `status-badge-pill` - Tinted status badge / pill

The tint recipe repeated across TierBadge, _StatusChip and _ChannelChip: pill radius, background colour at 10-15% alpha, border at 30%, label in the full colour, optional compact size.

- Interface: TierBadge({tier, compact}); _StatusChip({label, color}); _ChannelChip({icon, label, color, disabled, onTap})
- External: none
- Evidence: Used in the running app; reviewed in on-device feedback rounds (progress.md Session 6, findings.md 2026-03-03 'User Feedback Resolutions'). Three divergent implementations. No automated tests exist for this unit (repo has no test/ dir).
- To generalise: Unify into Badge(label, tone: neutral|accent|success|warning|danger|info, size, icon) with contrast-checked foreground per tone (gold/green fail 4.5:1 on light surfaces).

### `stat-card` - Stat / KPI card

Three private variants of the same KPI tile: uppercase label + icon + Space Grotesk value + optional subtitle ('/ 1,000') + delta chip (green/red); a 2x2 grid card with icon, trend and caption; and a centred value/label strip. Deltas are hard-coded '+0'.

- Interface: _StatCard({label, value, icon, subtitle, change, changePositive, onPressed}); _StatGridCard({title, value, trend, icon, color}); _SummaryStat({label, value})
- External: phosphor_flutter
- Evidence: Used on dashboard, analytics, list detail; deltas are placeholders. No automated tests exist for this unit (repo has no test/ dir).
- To generalise: Merge into one StatCard with layout variants (compact, tile, strip), loading skeleton, delta with direction icon (not colour only), tabular numerals, tap target; drive from a data model.

### `health-donut-chart-legend` - Donut chart with centre label and legend

fl_chart PieChart donut (radius 16, centre 50, gap 2) with centre score + 'AVG SCORE' caption and a coloured-dot legend with counts. Zero-valued segments are clamped to 1, so empty stages still draw.

- Interface: _NetworkDonutChart({avgScore, stats: Map<String,int>}), _LegendItem({color, label, value})
- External: fl_chart ^0.70.2
- Evidence: Used on dashboard. No automated tests exist for this unit (repo has no test/ dir). Clamp(1,1000) misrepresents zero and large values.
- To generalise: Take generic series [{label, value, colour}]; remove clamp; add loading/empty states and Semantics summary; make colours come from a chart-series token list.

### `line-area-trend-chart` - Line + area trend chart

fl_chart LineChart: curved 3 px gradient stroke (primary to secondary), area fill gradient 20% to 1%, horizontal 8%-white grid, percent y labels, string x labels, no dots. Data and dates are hard-coded sample values.

- Interface: _HealthTrendChart() (no props)
- External: fl_chart ^0.70.2
- Evidence: Renders sample data only. No automated tests exist for this unit (repo has no test/ dir).
- To generalise: Accept series, x labels, formatter; add tooltips/touch, multi-series with series tokens, empty/loading, reduced-motion, Semantics summary.

### `funnel-progress-bars` - Pipeline funnel bars

Rows of label + 12 px track + gradient fill (share of total clamped 0.05-1) + count, with a looping shimmer on every bar. Good compact funnel/stage distribution view.

- Interface: _PipelineVisualization({stats: Map<String,int>}) with stages list [{label,key,color}]
- External: flutter_animate ^4.5.2
- Evidence: Used on analytics. No automated tests exist for this unit (repo has no test/ dir). Two stages share the same colour; the always-on shimmer is decorative motion.
- To generalise: Pass stages as data; unique colour per stage from series tokens; shimmer only on load; label + percent for accessibility.

### `section-header-label` - Uppercase section eyebrow header

The eyebrow label pattern (Inter 11, w600, letter-spacing 1.2, ALL CAPS, textTertiary) used 17 times; implemented as a public SectionHeader, a private duplicate and raw Text styles.

- Interface: SectionHeader({title}); AppTypography.sectionHeader
- External: none
- Evidence: Used in the running app; reviewed in on-device feedback rounds (progress.md Session 6, findings.md 2026-03-03 'User Feedback Resolutions'). No automated tests exist for this unit (repo has no test/ dir).
- To generalise: One SectionHeader widget with optional trailing action and Semantics(header: true); fix tertiary-text contrast; sentence-case alternative for localisation.

### `settings-row-kit` - Settings / list row family

Row primitives for grouped settings and detail lists inside a GlassCard: icon tile + title + subtitle + caret (_DataActionRow), title/subtitle + Switch (_ToggleRow), provider row with status dot + Connect button/Active text (_AccountRow), icon + label + value ListTile (_InfoRow), accent dot picker (_ColorDot).

- Interface: _DataActionRow({icon,title,subtitle,onTap}); _ToggleRow({title,subtitle,value,onChanged}); _AccountRow({icon,name,status,isConnected,onConnect}); _InfoRow({icon,label,value,onTap}); _ColorDot({color,isActive,onTap})
- External: phosphor_flutter
- Evidence: Used in the running app; reviewed in on-device feedback rounds (progress.md Session 6, findings.md 2026-03-03 'User Feedback Resolutions'). No automated tests exist for this unit (repo has no test/ dir).
- To generalise: Promote to public SettingsGroup + SettingsTile (leading, title, subtitle, trailing: caret|switch|status|button, destructive tone); 48 dp targets; semantics; dividers from theme.

### `filter-chip-row` - Filter / choice chip row

Horizontally scrolling pill chips (active = primaryContainer fill + accent text/border) for list filtering, plus an icon-chip variant for quick filters and a Material FilterChip variant (_TypeChip) for channel selection. Contains a state bug where 2 of 4 chips never appear active.

- Interface: _FilterChip({label, isActive, onTap}); _FilterChip({label, icon}); _TypeChip({label, icon, isSelected, onSelected})
- External: none
- Evidence: Used on contacts, search, interaction log. No automated tests exist for this unit (repo has no test/ dir). Active-state comparison uses different strings than the setter.
- To generalise: Single FilterChipRow(options[{id,label,icon}], selected, onChanged, multi); compare by id not label; 44 dp min height; Semantics(selected).

### `segmented-pill-toggle` - Segmented pill toggle

Two implementations of a pill segmented control: a full-width 44 px two-tab toggle (My Lists / Smart Lists) and a compact AND/OR toggle.

- Interface: _TabButton({label, isActive, onTap}); _LogicToggle({value, onChanged})
- External: none
- Evidence: Used on lists and rule editor. No automated tests exist for this unit (repo has no test/ dir).
- To generalise: One SegmentedPill<T>(options, value, onChanged, size); animated thumb; Semantics(selected, role tab/radio); theme-aware colours.

### `glass-bottom-sheet-kit` - Bottom-sheet scaffold (handle, rounded top, frosted/solid, draggable)

Seven hand-built modal sheets share one look (top radius 16-24, drag handle 40x4 at 30% tertiary, 20-24 padding, title + action row, optional frosted blur or DraggableScrollableSheet 0.4-0.9) but each re-draws the container. Unifying them is the highest-leverage cleanup.

- Interface: showModalBottomSheet wrappers: ChannelPickerSheet.show, RuleEditorSheet.show, ListMemberPickerSheet.show, InteractionLogDialog, _showMoreActions, _NotificationsSheet, _AddAccountSheet
- External: none
- Evidence: Used in 7 flows. No automated tests exist for this unit (repo has no test/ dir). Radii vary (16/20/24) and surface colours vary (surface, surfaceVariant, background).
- To generalise: AppSheet.show(context, title, trailing, child, size: auto|half|full, frosted) handling handle, safe area, keyboard inset, scroll controller, dismiss rules; use theme bottomSheetTheme for radius and colour.

### `action-channel-picker` - Action/channel chooser sheet

Frosted sheet listing available actions as brand-coloured pill chips (icon + label), with unavailable ones greyed at 35% in a 'Not available' group and an empty-state warning. Channel metadata (label, icon, colour, availability rule) lives in CommunicationService.allChannels.

- Interface: ChannelPickerSheet({contact, commService}).show(); CommunicationService.allChannels / getAvailableChannels(contact)
- External: phosphor_flutter
- Evidence: Used from contact detail. No automated tests exist for this unit (repo has no test/ dir).
- To generalise: Make it a generic ActionPicker(items[{id,label,icon,color,enabled,reason}]); show why an item is unavailable; Semantics and larger targets.

### `entity-list-row-card` - Entity list row (avatar ring + title/subtitle + meta + badge)

Four near-identical glass rows: ringed initials avatar, name, role, optional platform dots, tier badge/caret or 'Reach Out' pill. Lazy lists of these power Contacts, List detail, Search and Dashboard.

- Interface: _ContactRow({id,name,role,healthScore,tier,platforms}); _MemberRow({name,role,health,tier,id}); _SuggestionRow({id,name,reason,healthScore}); search result card
- External: phosphor_flutter, flutter_animate
- Evidence: Used on 4 screens. No automated tests exist for this unit (repo has no test/ dir). Initials code can throw on empty names; each row uses a blurred GlassCard.
- To generalise: Generic EntityRow(leading, title, subtitle, trailing[], onTap) with slots; non-blurred default; Dismissible/swipe actions; image avatar via cached_network_image fallback to initials.

### `initials-avatar` - Initials avatar helper

Initials-in-circle avatar re-implemented six times (CircleAvatar + name.split(' ').map(w => w[0])), with crash risk on empty names/double spaces and no image support.

- Interface: (none; inline)
- External: cached_network_image (declared, unused)
- Evidence: Pattern appears in 6 files. No automated tests exist for this unit (repo has no test/ dir). Crash-prone.
- To generalise: Create Avatar(name, imageUrl, size, ringScore?, tone) with safe initials (Unicode-aware, max 2), deterministic background tint from name hash, image fallback, Semantics label.

### `collapsing-profile-header-tabs` - Profile detail page: collapsing hero + quick actions + pinned tabs

CustomScrollView with SliverAppBar (expanded 240, transparent, accent-tinted gradient banner, ringed avatar scale-in, name and 'title at company'), a row of 56 px quick-action tiles, a pinned 3-tab TabBar via SliverPersistentHeader and TabBarView inside SliverFillRemaining; tabs: Overview (grouped info cards), Interactions (timeline), Insights (AI snapshot + special events).

- Interface: ContactDetailScreen({contactId}); _QuickActionButton; _SliverTabHeaderDelegate; _OverviewTabContent; _InteractionsTabContent; _InsightsTabContent
- External: flutter_markdown ^0.7.7+1, url_launcher ^6.3.1, flutter_animate
- Evidence: Core screen of the app; iterated through feedback sessions ('Data Depth [Expanded]'). No automated tests exist for this unit (repo has no test/ dir).
- To generalise: Extract ProfileScaffold(header, actions, tabs[]) taking slots; fix nested scrolling (NestedScrollView) and light-mode colours; 'title at company' guard when either part is empty (currently renders ' at ').

### `dashboard-home-template` - Dashboard / home template

Sliver home screen: greeting header with initials avatar and 4 icon actions, 2-up stat cards, donut health card with legend, 'today's events' card, 'daily outreach' card with sync pill, 100 dp bottom padding for the nav. Time-aware greeting.

- Interface: DashboardScreen (ConsumerWidget) with private cards
- External: fl_chart, go_router, flutter_riverpod
- Evidence: Main tab; hard-coded owner name/initials and placeholder deltas. No automated tests exist for this unit (repo has no test/ dir).
- To generalise: Make a DashboardTemplate(header, kpis[], sections[]) of card slots; remove personal literals; real greeting by locale; empty/loading skeletons.

### `settings-page-template` - Settings page template

Long scrolling settings: profile card (avatar picker + edit name dialog), 'Visual Interface' (dark switch + accent dots), 'Connected Intelligence' (provider rows), 'Cloud Sync & Backup' (online dot, last synced, pending chip, import/enrich/mirror/push/backend URL/sign out), 'Data & Export' (CSV/vCard/import). Uppercase section eyebrows over GlassCard groups.

- Interface: SettingsScreen; _showEditProfileDialog; _showBackendUrlDialog
- External: file_picker ^10.3.10, image_picker ^1.1.2, share_plus ^12.0.1
- Evidence: Used; 916-line file mixing UI and side-effects. No automated tests exist for this unit (repo has no test/ dir).
- To generalise: Split into declarative sections of SettingsTile; move actions to controllers; confirm destructive actions; persist theme; account/profile/billing slots for other apps.

### `splash-onboarding-intro` - Splash and welcome/onboarding

Animated splash (logo scale + shimmer, wordmark fade/slide, spinner, fixed 2.5 s timer) and a welcome screen (glass logo tile, wordmark with accent, tagline, 3 value-prop cards with staggered 200 ms fades, full-width CTA, sign-in link). The welcome route is never reached and the sign-in link is a no-op.

- Interface: SplashScreen, OnboardingScreen, _ValuePropCard({icon,title,description})
- External: flutter_animate ^4.5.2, phosphor_flutter
- Evidence: Splash is live; onboarding is orphaned. No automated tests exist for this unit (repo has no test/ dir).
- To generalise: Take brand (logo widget, name, tagline), value props list and CTA callbacks as parameters; skip artificial 2.5 s delay (wait for init); respect reduced motion; real first-run flag and auth gate.

### `icon-grid-list-page` - Icon-card grid page + list detail

Segmented 'My / Smart' toggle over a 2-column grid of emoji cards (name, count, sparkle for rule-based); detail page with three summary stats and member rows; add-list dialog with emoji + name.

- Interface: ListsScreen; ListDetailScreen({listId, listName}); _ListCard({id, emoji, name, color, isSmart})
- External: emoji_picker_flutter (declared, unused)
- Evidence: Used. No automated tests exist for this unit (repo has no test/ dir). Default title 'Investors' leaks if route extra is missing.
- To generalise: Generic CollectionGrid(items, onCreate) and DetailHeaderStats(stats[]); real emoji picker; confirm-delete and rename.

### `fullscreen-search-screen` - Full-screen search with suggestions

Autofocus search with back and clear, an empty state with AI suggestions, recent searches and quick-filter chips, and a live results list over an in-memory filter. Recent searches and suggestions are hard-coded; suggestion chips do nothing.

- Interface: SearchScreen; searchControllerProvider (StateProvider<String>); filteredContactsProvider
- External: flutter_riverpod, flutter_animate
- Evidence: Used. No automated tests exist for this unit (repo has no test/ dir).
- To generalise: Persist recents; debounce; highlight matches; keyboard action 'search'; separate filter state from query; result sections; semantics for live result count.

### `empty-state` - Empty state block

Centred 48 px tertiary icon + titleMedium + bodySmall hint, repeated four times (one omits the icon). Copy pattern: 'No X found' + a next-action hint.

- Interface: (none; inline)
- External: phosphor_flutter
- Evidence: 4 copies. No automated tests exist for this unit (repo has no test/ dir).
- To generalise: EmptyState(icon, title, message, action) with optional illustration; also LoadingState (skeleton) and ErrorState(retry) siblings.

### `rule-builder-sheet` - Rule / query builder sheet (AND/OR + field/operator/value)

Draggable sheet to edit a SmartRuleGroup: AND/OR toggle, rows of field dropdown + operator dropdown (is, is not, contains, >, <, >=, <=, is empty, is not empty, is one of) + value, add/remove, value hidden for null operators. Pairs with a pure-Dart evaluate() engine and JSON-serialisable rules.

- Interface: RuleEditorSheet.show(context, initialRules) -> SmartRuleGroup?; SmartRuleGroup{logic, rules[]}, SmartRule{field, operator, value}, RuleField/RuleOperator enums
- External: none
- Evidence: Smart-list feature works end to end (engine + UI). No automated tests exist for this unit (repo has no test/ dir). Engine is pure Dart and testable.
- To generalise: Make field list and per-field operator/value editors schema-driven (type-aware: text, number, enum, date); nested groups; accessible dropdown labels; unit tests for the engine.

### `form-screen-pattern` - Create/edit form screen pattern

Form with GlobalKey, uppercase label above each filled TextFormField, per-field keyboardType, one required validator, AppBar close + Save that becomes a spinner, load-then-populate for edit, destructive outlined Delete with confirm. Gaps: no textInputAction/autofill, no email/URL validation, no date picker, avatar tile is inert.

- Interface: ContactFormScreen({contactId}); _buildTextField({label, controller, hint, validator, keyboardType})
- External: flutter_riverpod, drift (Value)
- Evidence: Used for new/edit. No automated tests exist for this unit (repo has no test/ dir).
- To generalise: Extract AppTextField(label, ...) + FormScaffold(saving, onSave, onDelete) with validators library (required, email, phone, url, date), field focus chain, dirty-state guard, snackbar on error.

### `extracted-field-review-form` - Extracted-field review form with confidence

Review screen for machine-extracted data: card thumbnail(s), 'Add Back of Card' merge, editable fields each with a confidence indicator (green check vs amber warning under 0.6, amber focus ring), an 'AI Enrichment' switch and Save. Confidence values are hard-coded 0.4-0.95, not from OCR.

- Interface: ScanReviewScreen({imagePath, scannedContact}); _buildFieldRow({label, controller, icon, confidence})
- External: image_picker ^1.1.2
- Evidence: Used in scan flow. No automated tests exist for this unit (repo has no test/ dir). Confidence is fake.
- To generalise: Accept fields[{key,label,icon,value,confidence}] from the extractor; show 'low confidence, please check' text; side-by-side source image; diff vs existing record.

### `scan-frame-overlay` - Camera scan frame, controls and QR overlay

Camera screen UI: 1.6:1 card guide frame with four 30 px accent corner brackets over the preview, gallery / 80 px white shutter / QR controls, processing scrim; QR screen with rounded-corner CustomPainter overlay, torch toggle (warning colour when on) and a result dialog (Scan Again / primary action).

- Interface: ScannerScreen, QrScannerScreen, _ScanOverlayPainter
- External: camera ^0.11.0+2, mobile_scanner ^7.2.0, image_picker
- Evidence: Used. No automated tests exist for this unit (repo has no test/ dir).
- To generalise: Separate pure UI overlay from camera plumbing; aspect ratio and copy as parameters; haptic on detect; permission-denied state.

### `snackbar-feedback-system` - Global toast and connectivity feedback

Root ScaffoldMessengerKey plus a Riverpod listener that shows floating snackbars when connectivity flips (offline amber 'You are offline. Changes saved locally.'; online green 'Back online! Syncing N changes...'). Theme sets floating, radius 12, surfaceVariant background. 97 call sites elsewhere build ad-hoc snackbars with emoji prefixes.

- Interface: rootScaffoldMessengerKey; ref.listen<bool>(isOnlineProvider)
- External: flutter_riverpod, connectivity_plus ^7.0.0
- Evidence: Works on device. No automated tests exist for this unit (repo has no test/ dir). White text on the green and amber backgrounds fails contrast (1.74 and 1.67).
- To generalise: Toast service with typed levels (success/info/warning/error), dedupe/replace, optional action, contrast-safe tokens, icon not emoji, Semantics live region; message catalogue for localisation.

### `destructive-confirm-dialog` - Destructive confirmation dialog

AlertDialog with Cancel and a red confirm text button for delete contact (twice, with different wording) and disconnect account. No undo, no type-to-confirm for bulk actions.

- Interface: (none; inline showDialog<bool>)
- External: none
- Evidence: 3 copies. No automated tests exist for this unit (repo has no test/ dir).
- To generalise: confirmDestructive(context, title, message, confirmLabel) returning bool, optionally with undo snackbar; consistent copy; focus on Cancel.

### `offline-sync-status-ui` - Offline/sync status UI

Status card pattern: coloured dot + ONLINE/OFFLINE label, relative 'Last synced: 5m ago' (just now / m / h / d, then d/m/yyyy), amber 'N changes waiting to sync' chip, spinner pill for in-progress sync; backed by isOnline/pendingSyncCount/lastSyncTime providers.

- Interface: isOnlineProvider, pendingSyncCountProvider, lastSyncTimeProvider; _formatTimeAgo(DateTime)
- External: connectivity_plus, flutter_riverpod
- Evidence: Used; maps directly to constitution rules 1 and 10 (offline-first, show last updated). No automated tests exist for this unit (repo has no test/ dir).
- To generalise: SyncStatusBadge(state, pending, lastSyncedAt) + global banner variant; locale-aware relative time via intl; tap to retry.

### `ai-snapshot-card` - AI-generated content card (labelled, markdown)

Accent-tinted container (primary 5% fill, 15% border, radius 16) under an 'AI SNAPSHOT' eyebrow with sparkle, rendering Markdown with token-styled paragraph/strong/bullet styles, or an instructive empty prompt. Implements the 'AI Transparency' rule.

- Interface: inline in _InsightsTabContent
- External: flutter_markdown ^0.7.7+1 (check upstream maintenance status before reuse)
- Evidence: Used in Insights tab. No automated tests exist for this unit (repo has no test/ dir).
- To generalise: AiContentCard(markdown, generatedAt, onRegenerate, model label, feedback buttons); stale-badge; copy action; semantic label 'AI generated'.

### `interaction-timeline-tile` - Activity/timeline tile

Row with an 18 px icon in a surface tile, channel name, ISO date right-aligned and summary, fade+slide entrance; channel to icon mapping (phone, envelope, linkedin, coffee, chat).

- Interface: _InteractionTile({type, date, summary, icon})
- External: phosphor_flutter, flutter_animate
- Evidence: Used in Interactions tab. No automated tests exist for this unit (repo has no test/ dir). Dates are raw ISO strings.
- To generalise: TimelineTile with connector line, grouped by day, locale date formatting, expandable body.

### `brand-channel-palette` - Social/channel brand palette

Brand colours for LinkedIn, X, Instagram, WhatsApp, Facebook, Telegram, SMS, phone, email, defined three times with conflicting values (LinkedIn #0A66C2 vs #0077B5; Instagram #E4405F vs #E1306C) and X rendered in Colors.black.

- Interface: AppColors.linkedin/twitter/instagram/whatsapp/facebook/email; CommunicationService.allChannels[].color
- External: phosphor_flutter (brand glyphs)
- Evidence: No automated tests exist for this unit (repo has no test/ dir). Duplicated and inconsistent.
- To generalise: One BrandPalette keyed by provider id with light/dark foreground variants (X must invert); include icon and display name; used by badges, dots and pickers.

### `score-band-scale` - Score band scale (health/tier/stage)

Five-band green-to-red score scale (80/60/40/20 cut-points), four-step tier medals (gold, silver, bronze, grey) with T1-T4 labels, and text labels (Thriving, Healthy, Needs Attention, At Risk, Cold) that are defined but never displayed. Doubles as the donut series palette.

- Interface: AppColors.healthColor(int), tierColor(int), tierLabel(int); HealthScoreCalculator.getHealthLabel(int)
- External: none
- Evidence: Used in the running app; reviewed in on-device feedback rounds (progress.md Session 6, findings.md 2026-03-03 'User Feedback Resolutions'). No automated tests exist for this unit (repo has no test/ dir).
- To generalise: Generic ScoreScale(bands[{min,color,label}]) token; colour-blind-safe variant with icons/patterns; contrast-checked on both themes.

### `icon-conventions-phosphor` - Icon system conventions (Phosphor Bold)

One icon family everywhere (phosphor_flutter, Bold weight: 147 uses; 1 Fill) on a 16/20/24/32 size ladder; semantic icon choices (sparkle = AI, arrowsClockwise = sync, usersThree = contacts, crown = tier 1, heartbeat = health).

- Interface: PhosphorIconsBold.*; AppDimensions.iconSm/iconMd/iconLg/iconXl
- External: phosphor_flutter ^2.1.0
- Evidence: Consistent across all screens. No automated tests exist for this unit (repo has no test/ dir).
- To generalise: Publish an icon map (semantic name to glyph) and weight rules (Bold for nav, Regular for inline, Fill for active); web equivalent via @phosphor-icons.

### `motion-presets` - Motion presets (entrance, stagger, shimmer)

Implicit motion language scattered inline: fade + slide (Y 0.2/0.5, X 0.02-0.1), scale 400-800 ms easeOutBack, 200 ms stagger step, 200 ms nav dot and opacity, looping shimmer. Never centralised and never gated by reduced-motion.

- Interface: (none; inline .animate().fade().slideY(...) chains)
- External: flutter_animate ^4.5.2
- Evidence: Used in 6 files. No automated tests exist for this unit (repo has no test/ dir).
- To generalise: Define duration tokens (fast 150-200, base 300, slow 600-800), easing tokens, and extension methods (fadeInUp, staggered(index)); honour MediaQuery.disableAnimations.

### `notification-center-sheet` - Notification list sheet

Bottom sheet with title/close and tinted-icon notification tiles (icon circle, title, relative time, subtitle). Content is hard-coded; the layout puts Expanded in a min-size Column.

- Interface: _NotificationsSheet, _NotificationTile({icon, color, title, subtitle, time})
- External: phosphor_flutter
- Evidence: Static content only. No automated tests exist for this unit (repo has no test/ dir).
- To generalise: NotificationList(items[], onTap, onMarkRead) with unread dot, grouping by day, empty state.

### `connected-accounts-screen` - Connected accounts / integrations list

Account cards (provider avatar, email, status + last sync, sync and delete buttons), an 'Add account' provider chooser sheet (Google, LinkedIn, X, Instagram, WhatsApp) and Settings provider rows. Dark-locked and tied to ApiClient and google_sign_in; contains a mis-escaped error string.

- Interface: ConnectedAccountsScreen; _AccountCard({email, provider, status, lastSync}); _AddAccountSheet({onGoogle, onSocial})
- External: google_sign_in ^7.2.0, url_launcher
- Evidence: Used for multi-account sync. No automated tests exist for this unit (repo has no test/ dir).
- To generalise: Provider registry (id, name, icon, brand colour, scopes, connect handler) driving both screens; state chips (active, syncing, error, expired) with re-auth CTA; confirm disconnect.

### `design-rules-brief` - Written design rules brief

The 'Color System', 'Glassmorphism Rules' and 'Consistency Rules' sections of gemini.md: palette table, glass recipe (blur 12, 85-90% fill, 8-10% border), single nav/card/type-scale/spacing/radius rules and when glow/gradients/primary may be used. Useful as the human-readable seed of a design-system doc, but several rules are unmet in code.

- Interface: Markdown sections: Color System, Glassmorphism Rules, Consistency Rules
- External: none
- Evidence: Authoritative in project memory; drifted from code (see Inconsistencies 4). No automated tests exist for this unit (repo has no test/ dir).
- To generalise: Convert into a DESIGN.md template with token tables generated from the JSON token source and lint rules that enforce each rule.

### `interaction-log-sheet` - Quick-capture bottom sheet

Compact capture form in a sheet: channel choice chips (Meeting, Call, Email, LinkedIn), 4-line notes field with prompt copy 'What did you talk about?', full-width Save, keyboard-inset spacer.

- Interface: InteractionLogDialog({contactId})
- External: flutter_riverpod
- Evidence: Used. No automated tests exist for this unit (repo has no test/ dir). No validation or success feedback; saves empty notes.
- To generalise: QuickCaptureSheet(options, notePlaceholder, onSave) with validation, date/time picker, optimistic insert + toast.

## Coverage

Directory check (`git ls-files | cut -d/ -f1-3 | sort | uniq -c | sort -rn | head -60`), 479 tracked files:

| Directory / group | Files | Status |
|---|---|---|
| `android/app/.cxx` | 282 | Skipped: generated CMake build cache, no design content |
| `ios/Runner/Assets.xcassets` | 21 | Reviewed: stock Flutter AppIcon set and LaunchImage (viewed the 1024 px icon) |
| `backend/src/app` | 15 | Reviewed `page.tsx`, `layout.tsx`, `globals.css`, `page.module.css` (create-next-app template); `api/**` routes skipped (not experience) |
| `android/app/src` | 13 | Reviewed manifest, `styles.xml` (light/night), `launch_background.xml`, launcher mipmaps listed |
| `lib/core/widgets` | 6 | Read in full (5 widgets + barrel) |
| `lib/core/api` | 6 | Skipped (platform lens); `connectivity_monitor.dart` header skimmed |
| `lib/features/lists` | 5 | Read in full except the engine internals (enums read) |
| `lib/features/contacts` | 5 | Screens read in full; `contact_repository.dart` (498 lines) skipped as data logic; `health_score_calculator.dart` partly |
| `lib/app/theme` | 5 | Read in full |
| `lib/features/scanner` | 4 | Screens read in full; `ocr_service.dart` read for prompts and key (secret recorded by path only) |
| `lib/core/database` | 3 | Skipped (data lens; 3905-line generated file) |
| `backend/src/lib`, `ios/Runner.xcodeproj/*`, `ios/Runner.xcworkspace/*` | 3 each | Skipped (API helpers, Xcode tooling) |
| `lib/features/settings`, `onboarding`, `communication` | 2 each | Read in full / sheet read in full, `communication_service.dart` metadata read |
| `lib/features/search`, `dashboard`, `analytics`, `lib/core/services`, `lib/core/providers` | 1 each | Search, dashboard, analytics read in full; providers read lines 200-361 plus greps; `device_contacts_service.dart` strings only |
| `lib/main.dart`, `lib/app/router.dart`, `app_shell.dart`, `providers.dart` | 1 each | Read in full |
| `web/*` (7 files) | 7 | Read `index.html`, `manifest.json`; icons are stock Flutter |
| `tools/*.py` (5), `architecture/*.md` (6) | 11 | Python verification scripts skipped; architecture docs read |
| root `*.txt` analyzer/build outputs, `pubspec.lock`, `backend/package-lock.json` | ~20 | Skipped as noise/lockfiles |
| root docs | 6 | Read: `gemini.md`, `findings.md`, `progress.md`, `task_plan.md`, `README.md`, `PRD-RolodexAI.md` |

Absent (verified): `CLAUDE.md`, `AGENTS.md`, `WORK_LOG.md`, `TODO.md`, `PRODUCT.md`, `DESIGN.md`, `docs/`, any `test/` directory, any Tailwind/CSS design system.

Evidence limits: the Flutter app was not run (no Flutter SDK), so no screenshots of the product exist; `shots/tokens-dark.png` and `shots/tokens-light.png` are swatch renders of the token values only (Playwright, fallback system font). Contrast ratios were computed from hex values with the WCAG 2.x formula, blending translucent fills over their backing surface where stated.

Secrets (path and kind only, values not reproduced): `lib/features/scanner/presentation/ocr_service.dart` (hard-coded Google/Gemini API key constant) and `diff.txt` (the same kind of key inside a committed diff). No `.env`, keystore or credential files are tracked; `backend/.gitignore` ignores `.env*`.
