# ui-scaffold

## Use when
A React 19 UI module or app composes token classes (`text-step-1 text-ink-2`), renders links without importing a
framework, announces changes to screen readers, moves focus deliberately, and wants its UI rules enforced by tests
instead of prose. Every later ui module builds on this one.

## Not for
- The tokens themselves (design-tokens-contract) or finished components such as buttons and dialogs (later ui modules).
- Colour contrast checks: the token pairs gate and a real-browser pass own them; the axe runs here skip contrast.

## Install
`foundry add ui-scaffold`. Requires `design-tokens-contract@1`. Runtime pins: `tailwind-merge`, `clsx`,
`class-variance-authority`, `@radix-ui/react-slot`; React, React DOM and (for `./next`) Next are the app's own.
No env variables, tables or routes.

## Wire
```tsx
import { cn, cva, type VariantProps, Slot, AppLink, LiveRegion, SkipLink } from "<module>";
import { NextLinkProvider } from "<module>/next";       // the only file that imports next/*
// root layout: <NextLinkProvider><SkipLink /><LiveRegion /><main id="main">{children}</main></NextLinkProvider>
@import "<module>/css/a11y.css";   /* focus ring, .skip-link, .target-floor, forced-colors, reduced motion */
```
Classes: `cn(...inputs)` merges with every contract token registered (`CONTRACT_SCALE`: type steps as
`text-step-n2..step-display-xl`, the 60 roles and aliases as colours, spacing, radius, shadow, font). `createCn(scale)`
builds another merger from a `CnScale` (`textSizes`, `colors`, `spacing`, `radius`, `shadows`, `fonts`, `voices`,
`extraGroups`, `conflicts`); spread `CONTRACT_SCALE` to extend it. It throws on a colour named like another
utility (`lg`, `base`, `2`, `none`, `cover`), which registering would take over. `textSizesFromScale(scale, prefix?)` names steps
(`"-1"` becomes `step-n1`). `VOICE_CONFLICTS` lists the groups a voice clears. Type `ClassValue`.
Recipes: `cva` and type `VariantProps` (re-exported); `Slot` for `asChild` (re-exported).
Text: `humanize(s)`, `initials(name)`, `nameWithCount(label, n)` ("All, 860" as one name; an undefined count gives undefined).
Links: `LinkProvider({ component, navigate })` with a `LinkComponent` taking `LinkComponentProps` (`href`, `prefetch`);
`AppLink` renders it (a plain anchor without a provider, `data-slot="link"`); `useNavigate()` returns `navigate`.
`./next` exports `NextLinkAdapter` and `NextLinkProvider` (next/link plus `useRouter().push`).
Announce: `announce(message, politeness?)` with type `Politeness` ("polite" | "assertive"); `LiveRegion` mounts both
regions with ids `LIVE_REGION_IDS`; the message lands `ANNOUNCE_DELAY_MS` (100) after the clear.
Focus: `focusElement(el)` (adds tabindex -1 when needed, returns whether it took focus), `isFocusable(el)`,
`resolveTarget(target)` for a `FocusTarget` (selector, element or ref), `focusHeading({ selectors?, root?, sync? })`
after route changes. Hooks: `useReturnFocus(open, fallbacks)`, `useRescueFocus(fallback?, root?)`,
`useRovingTabIndex(count, { orientation, loop, dir, initial })` returning `{ activeIndex, setActiveIndex,
getItemProps }` (type `RovingItemProps`); the pure step is `nextRovingIndex(current, key, count, options)` with
`RovingOptions` and `RovingOrientation`. Pass `dir: "rtl"` in right-to-left layouts: the left and right arrows swap.
Landmarks: `SkipLink({ target = "main" })`, `VisuallyHidden`, `ScrollRegion({ label })` (focusable named region).
Rules: `rule-packs/ui.rules.mjs` exports `uiRules(options)`, `runRules(pack, files)`, `hasErrors`, `formatViolations`,
`RULES` (id, contract number, rule) and `lex(text, css?)` (comments blanked; strings and comments with lines).
Read the app's files in its own architecture test and pass `{ path, text }` pairs; `docs/UI-CONTRACT.md` is the rule
list (U1 to U17) with the prettier and ESLint snippets.

## Gotchas
- Without the token registry tailwind-merge reads an unknown `text-*` as a colour and drops the size beside it (a
  badge at 13px instead of 11px). Never call `twMerge` directly; use `cn` or a `createCn` merger.
- The registry is generated from the token contract. A new step or role needs no edit here, but a name that is both a
  size and a colour (or not a class suffix) makes `createCn` throw: rename the token.
- Voices are one-direction: a later voice clears size, family, weight, leading, tracking and case; a later size after
  a voice is kept beside it.
- tailwind-merge and Tailwind stay pinned; an upgrade can rename class groups, so run the cn tests on every upgrade.
- Mount `LiveRegion` once near the root. `announce` creates a missing region on first use, but one region per page
  reads every message twice. Messages are cleared then set after `ANNOUNCE_DELAY_MS` so repeats are read again.
- `useReturnFocus` belongs in the component that owns `open`. It reads the focused element during the render in
  which `open` turns true, before an autoFocus field or a child's layout effect moves focus into the content. When the
  trigger is gone on close it walks the fallbacks, then `focusHeading`. `useRescueFocus` only acts when focus fell to
  the body.
- Nothing outside `src/next.tsx` may import next/* or server-only (a test checks it). Keep cva recipes in files
  without "use client" so server components can style links with them.
- The rule pack is pure (no fs): an escape hatch is `ui-allow: <rule> <reason of eight or more characters>` in a
  comment on the line or the line above, and an unused or reasonless hatch is itself a violation. Deep imports are
  caught in every specifier shape (alias, relative, src-rooted, require, dynamic). The text rules skip tests and
  specimens by default (`textIgnore`).

## Verify
`foundry verify ui-scaffold --strict`. The jsdom and axe tests need `jsdom` and `vitest-axe` from the dev pins.
