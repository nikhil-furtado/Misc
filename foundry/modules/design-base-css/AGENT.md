# design-base-css

## Use when
Any web app or static site on the token contract needs its base stylesheet: a small reset that reads contract roles, a focus ring nothing can remove (Tailwind v4 `outline-none` included), 44px touch targets and 16px fields on phones, a three-level motion contract (full, reduced, static) with keyframes, utilities and matching JS constants, forced colours, print, and a safe-area / dvh / short-landscape kit.
- If you need "the focus ring keeps disappearing", "the page zooms when an input is focused" or "a bottom bar hides under the toolbar", import `css/index.css`.
- If you need "respect reduced motion everywhere, including a stored user choice", wire `initMotion` and use the `fd-` motion utilities or the `reduced:` variant.

## Not for
- Colour roles, scales or the theme itself: design-tokens-contract (roles) and design-tokens-build (the built tokens.css and the contrast gate).
- React motion components (`<Reveal>`, a provider) or a theme / motion settings screen: ui-motion-kanban and design-theme-runtime build on these scripts.
- Proving rendered pages: `getAnimations()`, real coarse-pointer sizes and safe-area screenshots run in a browser (the catalog-site tour).

## Install
`foundry add design-base-css` (needs design-tokens-contract and design-tokens-build). No env variables, tables or routes and no runtime packages; postcss, tailwindcss, typescript and jsdom are test-only pins.

## Wire
```css
/* app.css: tokens first, then Tailwind (if any), then this module; tailwind.css only in a Tailwind entry */
@import "./tokens/tokens.css";
@import "tailwindcss";
@import "./foundry/design-base-css/css/index.css";
@import "./foundry/design-base-css/css/tailwind.css";
```
```html
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
<a class="fd-skip-link" href="#main">Skip to content</a> ... <main id="main">
<script type="module">
  import { initMotion, initSkipLinks, observeReveal, staggerIndex, printInLight } from "./foundry/design-base-css/js/index.js";
  initMotion(); initSkipLinks(document); staggerIndex(document); observeReveal(document); printInLight();
</script>
```
CSS parts (each importable alone; `css/index.css` imports them in this order): `base.css` (reset, ring, coarse-pointer floors), `safe-area.css`, `a11y.css`, `motion.css`, `forced-colors.css`, `print.css`, then `focus.css` LAST and unlayered.
Knobs (set on `:root` or an element): `--fd-focus-width` (grows only, never below 2px), `--fd-focus-offset`, `--fd-target-min` (grows only, never below 44px), `--fd-header-h` / `--fd-footer-h` (sticky bar heights for scroll padding), `--fd-pad` (design minimum beside a safe-area inset), `--fd-reveal-shift`, `--fd-stagger-max`, `--fd-stagger-step` and the `--fd-duration-*` / `--fd-ease-out-expo` motion tokens.
Classes: `.fd-sr-only`, `.fd-sr-only-focusable`, `.fd-skip-link`, `.fd-tnum`, `.fd-touch-target`; `.fd-min-h-screen-safe`, `.fd-h-screen-safe`, `.fd-pt-safe` / `-pr-` / `-pb-` / `-pl-` / `.fd-px-safe`, `.fd-scroll-pad-header`, `.fd-ring-room`, `.fd-short-hide`, `.fd-short-static`; `.fd-fade-up`, `.fd-fade-in`, `.fd-stagger`, `.fd-shimmer`, `.fd-pulse`, `.fd-marquee`, `.fd-reveal`; print: `data-print="hide"`, `.fd-no-print`, `.fd-print-url`. Attributes: `<html data-motion="reduced|static">` (none means full), `data-motion-keep` (opt out of the blanket). Tailwind variants: `short:`, `reduced:`, `motion-static:`.
JS (`js/index.js`, vanilla ESM, no dependencies; every function takes its window or document, so tests pass fakes):
- Motion: `DURATION` (ms) and `EASE` (bezier points) equal the CSS; `easeCss(name)`; `MOTION_LEVELS`, `MOTION_STORAGE_KEY` ("fd-motion"); `resolveMotion(stored, osReduced)`; `prefersReducedMotion(win?)`; `readStoredMotion(storage, key?)`; `applyMotion(doc, level)`; `currentMotion(win?)`; `initMotion({ win?, key? })` returns `{ level, dispose }`; `setMotionPreference(level, { win?, key? })` returns the level applied; `countUp(el, to, { from?, duration?, format?, win?, level? })` returns a cancel; `globalWindow()`.
- Page: `observeReveal(root, { selector?, threshold?, rootMargin?, win? })` returns dispose; `staggerIndex(root, { selector? })`; `focusTarget(el)`; `initSkipLinks(doc)` returns a remover; `VIEWPORT_CONTENT`, `withViewportFit(content)`, `ensureViewportFit(doc)`; `printInLight(win?)` returns a remover.

## Gotchas
- Import order matters. Put this module after the token stylesheets and after `@import "tailwindcss"`; never wrap `index.css` or `focus.css` in a `@layer`, and keep `focus.css` last: its `:focus-visible { --tw-outline-style: solid }` is unlayered on purpose, so Tailwind's `outline-none focus-visible:outline-2` still draws a ring.
- The ring is `!important` in `@layer base`, the strongest author declaration: no component, utility or `!outline-none` removes or thins it. Change it only through `--fd-focus-width`, `--fd-focus-offset` and the contract's `--ring`; a box-shadow ring vanishes in forced colours, where this one turns `Highlight`.
- On coarse pointers controls get `min-height: max(44px, var(--fd-target-min)) !important` and fields 16px text `!important`, so a `min-h-8` or `text-sm` utility does not shrink them there; raise `--fd-target-min` for bigger targets. A textarea's floor is not important (its own `min-h-*` wins).
- Hover styles belong inside `@media (hover: hover) and (pointer: fine)` (Tailwind v4's `hover:` already is); a tap otherwise leaves the hover state stuck.
- Reduced motion: each infinite animation is stopped by name (`animation: none`), never shortened (0.01ms of an infinite animation flickers); one-shot entrances become a 150ms opacity fade; everything else, third-party and `animate-*` utilities included, is cut to 0.01ms and run once so `animationend` / `transitionend` still fire. A component that times its own animation can still be surprised: mark it `data-motion-keep` and give it its own reduced rule. A new `@keyframes` needs its own override in all three blocks (a test enforces it here).
- The OS setting caps a stored "full": CSS applies the reduced rules whatever `data-motion` says, and `initMotion` follows the OS change event both ways. "static" is never loosened.
- Motion added later (an animation library, a carousel, a preset) must read the same preference: call `initMotion()` before it starts and gate it on `currentMotion()` or the `reduced:` variant, so "static" short-circuits observers before they mount. Libraries added after the fact are where reduced motion usually goes missing.
- A reveal is hidden only once `observeReveal` marks it pending: without script, without IntersectionObserver, under "static" and in print it is shown, so content never depends on JS.
- Use dvh with the vh line before it (`.fd-min-h-screen-safe`), never plain `100vh` for a full-height shell: the toolbar clips bottom bars. Without `viewport-fit=cover` every `env(safe-area-inset-*)` is 0; use `VIEWPORT_CONTENT` in server-rendered HTML (`ensureViewportFit` fixes it only after the first paint). Never add `maximum-scale` or `user-scalable=no`.
- Scrollers clip their children's outlines: give a horizontal strip, list pane or table `.fd-ring-room`. Set `--fd-header-h` when a sticky header exists, or anchors land under it.
- print.css declares no colour token (the contrast gate measures every one): a dark theme prints light through `printInLight()` plus the system `Canvas` / `CanvasText` colours.
- Gate the parts, not `tailwind.css`: run design-tokens-build's `gateCss` over tokens.css and `css/*.css` except `tailwind.css` (it holds `@custom-variant`, which the gate refuses by design) with `focusRing: true` and `ignore: [{ selector: "@import", reason }]`.

## Verify
`foundry verify design-base-css --strict`. The tests run with `node --test test/*.test.mjs`; the Tailwind tests need `FOUNDRY_TAILWIND_DIR` (an install of the pinned tailwindcss) and the real-DOM test `FOUNDRY_JSDOM_DIR` (pinned jsdom), and each skips with its reason when absent. Browser legs (`getAnimations()` under `reducedMotion: 'reduce'`, screenshots at 320x568, 390x844 and 844x390 with insets) run in the catalog-site tour.
