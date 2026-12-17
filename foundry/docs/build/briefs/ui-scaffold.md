# Brief: ui-scaffold

UI package scaffold: cn(), link seam, a11y kit, UI conventions contract

| field | value |
|---|---|
| layer | foundation |
| kind | ui |
| track | ts-next |
| tier | A |
| wave | 3 |
| cut | core |
| priority | P0 |
| effort | M |
| weight | 3.0 |
| dest | modules/ui-scaffold |
| size_budget | {"src_lines": 1500} |
| also_writes | [] |

Summary: React-19 UI base every ui module builds on: cn() that keeps custom token classes, LinkProvider seam so UI never imports next/*, live regions, focus return, skip link, roving tabindex, and the enforceable UI conventions contract.

## Dependencies (must already be built; read their AGENT.md or README, import only through exports)

- `design-tokens-contract` -> `modules/design-tokens-contract` (design/lib)
- `module-verify` -> `tools/gates` (tooling/tool)
- `foundry-schemas` -> `tools/schema` (tooling/tool)
- `toolchain-root` -> `tools/toolchain` (tooling/tool)

## Deliverables

- modules/ui-scaffold/module.json (manifest per tools/schema/module.schema.json: discover block with capabilities from the closed vocabulary, requires, env, tables, routes, lessons with invariant ids, size budget)
- modules/ui-scaffold/AGENT.md (90 lines or fewer, fixed headings: Use when, Not for, Install, Wire, Gotchas, Verify)
- modules/ui-scaffold/PROVENANCE.md (sources and absorbed candidate ids, plus a Ported tests table: every test file named in this unit's sources is listed as ported (with the new test title) or not portable (with the reason); excluded from copy-in, never copied into apps)
- modules/ui-scaffold/CHANGELOG.md ([security] and [breaking] tags drive foundry upgrade)
- modules/ui-scaffold/src/*.tsx (react only: no next/* and no server-only imports; links go through LinkProvider)
- modules/ui-scaffold/src/index.ts (public surface, token classes only, no raw colours)
- modules/ui-scaffold/specimens.tsx (every component in every state; rendered by the kitchen-sink in all themes and modes)
- modules/ui-scaffold/test/*.test.tsx (vitest + jsdom + axe without the colour-contrast rule; test titles cite invariant ids)

## Acceptance (every item must be demonstrably true; run the commands)

- foundry verify ui-scaffold --strict exits 0 once module-verify and module-verify-runtime exist; until then (Tier A bootstrap) accept on strict tsc, the unit's own tests under TZ=Asia/Kolkata and UTC, and guard-scanners over modules/ui-scaffold. kit-conformance re-runs verify --strict on every Tier A module and sends a failing unit back to its owner
- PROVENANCE.md lists every source test file of this unit as ported or not portable with a reason (check C24); every candidate verification item below maps to a test, a manifest lesson, an AGENT.md gotcha or a recorded not-testable reason
- tsc --noEmit strict
- vitest: cn() keeps a custom text-dense class when merged with text-sm and still dedupes p-2 p-4
- vitest: AppLink renders a plain anchor with no provider and the supplied component with one
- Unit: for every custom size S and every colour token C, `cn('text-S text-C')` keeps both; `cn('text-sm text-S')` keeps the last.
- Regression: badge `text-[11px]`-equivalent plus colour class renders 11px in a jsdom computed-style fixture.
- `tsc --noEmit` and an import test for server and client components.
- vitest: announce clears then sets so repeated messages are re-read
- vitest: useReturnFocus uses the fallback list and survives re-renders
- vitest: SkipLink moves focus to main
- vitest fixtures for each rule: passing and failing tree via arch-rules-enforcer's runRules.
- Smoke: run the rule pack against the template app (exit 0) and a fixture with a raw hex and an emoji (exit 1).
- node:test parses the UI conventions document and fails for any rule line that lacks an `Enforced by:` path that exists in the repository or the literal word `manual`
- Every component in specimens.tsx renders in every theme and mode in the kitchen-sink with zero serious or critical axe violations in jsdom (colour contrast is proven by the token pair gate and the catalog-site real-browser pass, not here)
- src line count is within the size budget for effort M

## Notes

- tailwind-merge silently drops custom token classes (text sizes, colours) unless told about them: cn() must use extendTailwindMerge with the kit's token names (named test).
- ui-conventions-contract lives here (not in design-doctrine) so Tier A has no dependency on a later doctrine unit.
- Absorbs candidates: ui-package-scaffold, class-merge-cn, ui-a11y-kit, ui-conventions-contract.
- Interface sketches: [ui-package-scaffold] Exports: cn(...inputs), createCn(tokenScale), humanize(s), initials(name), LinkProvider({component, useNavigate}), AppLink, useNavigate(), Slot re-export, cva re-export. Package layout: src/components/<name>.tsx (one file per primitive, data-slot attributes), src/lib, test/, exports map with subpaths (@foundry/ui/butt… || [class-merge-cn] `createCn({textSizes: string[], extraGroups?: Record<string, string[]>, conflicts?: ...}) -> cn`; default `cn(...inputs: ClassValue[]): string`; `textSizesFromScale(scale)` helper reading type-system step names. || [ui-a11y-kit] announce(message, politeness); <LiveRegion/>; focusHeading(); useRescueFocus(); useReturnFocus(open, fallbacks); <SkipLink target/>; <VisuallyHidden/>; <ScrollRegion label/>; nameWithCount(label, n); a11y.css (focus ring, forced-colors, reduced-motion, target floor). || [ui-conventions-contract] docs/UI-CONTRACT.md (rules U1..Un: rule, reason, enforced-by), rule-packs/ui.rules.mjs exporting `uiRules({ barrel, tokensGlob, bannedText, allowSpinnerIn })` for arch-rules-enforcer, and prettier/ESLint config snippets. Rules shipped: barrel-only imports, no raw colour literals outside tokens, no emoji, no spinner in…
- Lesson L1106 [ui-package-scaffold]: Without extendTailwindMerge, custom size and label classes are dropped silently when merged (evntx and getfit both hit this).
- Lesson L1107 [ui-package-scaffold]: A UI package that imports next/link cannot be reused in a non-Next app; evntx fixed this with a seam provider.
- Lesson L0330 [class-merge-cn]: tailwind-merge treats unknown `text-*` classes as colours or sizes depending on position; unlisted custom sizes silently drop (getfit: 634 badges at 13px not 11px).
- Lesson L0331 [class-merge-cn]: Every new type step or colour token must register in the merge config; generate it from the scale.
- Lesson L1157 [ui-a11y-kit]: Repeating the same message to a live region is not re-read unless the region is cleared first.
- Lesson L1158 [ui-a11y-kit]: Focus must move deliberately after route changes and removals (rescue focus).
- Lesson L0447 [ui-conventions-contract]: Prose UI rules drift: raw hex despite a tokens rule and 366 emoji despite a no-emoji rule.
- Lesson L0448 [ui-conventions-contract]: Barrel-only imports keep primitives swappable and make the layer rule testable.
- Lesson L0449 [ui-conventions-contract]: User-facing language is a contract: requirement ids and internal vocabulary in UI text are defects (picasso).
- Lesson L0450 [ui-conventions-contract]: Status must never be conveyed by colour alone; make the component API require an icon or label.
- Lesson L0451 [ui-conventions-contract]: Skeletons for known layouts, spinners only for unknown durations.
- Risk [ui-package-scaffold]: cn() duplicates design-tokens class-merge-cn; keep one owner and re-export it here.
- Risk [ui-package-scaffold]: Subpath exports complicate bundler config for consumers; keep one barrel plus subpaths and test both.
- Risk [class-merge-cn]: Tailwind version bumps change class group names; pin and test.
- Risk [ui-conventions-contract]: Overlaps ui and design clusters; this candidate owns only the enforcement and the document.
- Externals (pin each in pins.json, never in the unit): @radix-ui/react-slot, @testing-library/react, class-variance-authority, clsx, tailwind-merge, vitest, vitest-axe
- Split seam if it overruns: (a) class-merge-cn, ui-a11y-kit, ui-conventions-contract; (b) ui-package-scaffold. (b) uses only (a)'s exported types.
- Tier A bootstrap: `foundry verify` does not exist yet when this unit is built. Accept on strict tsc, the unit's own tests (TZ=Asia/Kolkata and UTC) and guard-scanners over the unit directory; the unit is verified for real when kit-conformance re-runs `foundry verify --strict` over every Tier A module.

## Sources (read-only repositories under /home/user/<repo>; read at the seam, not whole)

- **evntx** (primary): [ui-package-scaffold] cn() built on extendTailwindMerge with custom size and label groups; humanize() and initials(); LinkProvider/AppLink/useNavigate so the UI package never imports next/*; package layout with a test directory. | [class-merge-cn] `extend` groups for custom sizes, `font-id`, `h-row`/`h-ctl`, and label voices with `conflictingClassGroups`.
  - `/home/user/evntx/packages/ui/src/lib/utils.ts`  [69 lines]
  - `/home/user/evntx/packages/ui/src/components/link.tsx`  [58 lines]
- **getfit** (primary): [class-merge-cn] `extendTailwindMerge` with `override` and the incident record: 634 badges rendered at 13px instead of 11px because tailwind-merge conflated `text-` size and colour groups. | [ui-a11y-kit] nameWithCount and accessible-name helpers, scroll-region wrapper.
  - `/home/user/getfit/src/lib/cn.ts`  [79 lines]
  - `/home/user/getfit/src/lib/a11y.ts`  [19 lines]
- **gmblr** (primary): (App.tsx :162-182) | [ui-a11y-kit] say() announcer with clear-then-set, focusHeading, useRescueFocus, usePhone.
  - `/home/user/gmblr/src/App.tsx`  [1761 lines]
- **picasso** (primary): [ui-conventions-contract] UI barrel contract and the tests that enforce it; banned requirement ids and retired vocabulary in UI text.
  - `/home/user/picasso/docs/ARCHITECTURE.md`  [253 lines]
  - `/home/user/picasso/src/components/ui/index.ts`  [248 lines]
  - `/home/user/picasso/tests/unit/architecture.test.ts`  [552 lines]
  - `/home/user/picasso/src/lib/vocabulary.ts`  [157 lines]
- **edubuddy** (secondary): [ui-conventions-contract] UI agent rules and the primitives/charts barrels.
  - `/home/user/edubuddy/CLAUDE.md`  [133 lines]
  - `/home/user/edubuddy/src/components/ui/index.tsx`  [434 lines]
  - `/home/user/edubuddy/src/components/charts/index.tsx`  [957 lines]
- **isw** (secondary): [ui-package-scaffold] Shared shadcn-style package consumed by two Next apps; buttonVariants kept in a non-'use client' file so server components can style links. Counter-example: data-table imports @tanstack/react-table without declaring it.
  - `/home/user/isw/packages/ui/src/components`  [dir, 24 files, 2160 lines]
- **nitksaa** (secondary): [ui-conventions-contract] UI conventions section and formatting config.
  - `/home/user/nitksaa/docs/BUILD-CONVENTIONS.md`  [163 lines]
  - `/home/user/nitksaa/docs/DECISIONS.md`  [340 lines]
  - `/home/user/nitksaa/.prettierrc.json`  [9 lines]

## Absorbed candidates (4)

### ui-package-scaffold: UI package scaffold: cn(), link seam, exports map, test harness  [P0/M]

The shell every other ts-next UI candidate lives in: a workspace package (@foundry/ui) with a tailwind-merge-aware cn(), a framework-agnostic link/navigation seam, per-component subpath exports, a 'use client' policy, and a vitest + axe test harness wired to the semantic token contract.

**best_of_breed_reason**:
evntx is the only repo that solved both halves of the package problem: a cn() that does not silently drop custom classes (read utils.ts: extendTailwindMerge with custom text-size and label groups) and a link seam that keeps the package framework-agnostic (read link.tsx). isw shows the server-component hazard (buttonVariants must live outside 'use client'). Everything evntx hard-codes (Datum token names surface-1/ink-1/line-2/signal, 2px radius) is parameterised.

**interface**:
Exports: cn(...inputs), createCn(tokenScale), humanize(s), initials(name), LinkProvider({component, useNavigate}), AppLink, useNavigate(), Slot re-export, cva re-export. Package layout: src/components/<name>.tsx (one file per primitive, data-slot attributes), src/lib, test/, exports map with subpaths (@foundry/ui/button). Token contract: components only reference semantic classes (bg-surface-1, text-ink-1, border-line-1, bg-accent) defined by tokens-core.

**generalization**:
- Ship a default AppLink (plain anchor) and a Next adapter (next/link + useRouter) in a separate subpath so the core stays free of next imports.
- Add an architecture test: no file in the package may import next/*, app code, or an undeclared dependency.

**verification**:
- tsc --noEmit strict
- vitest: cn() keeps a custom text-dense class when merged with text-sm and still dedupes p-2 p-4
- vitest: AppLink renders a plain anchor with no provider and the supplied component with one

**risks**:
- cn() duplicates design-tokens class-merge-cn; keep one owner and re-export it here.
- Subpath exports complicate bundler config for consumers; keep one barrel plus subpaths and test both.

**lessons**:
- Without extendTailwindMerge, custom size and label classes are dropped silently when merged (evntx and getfit both hit this).
- A UI package that imports next/link cannot be reused in a non-Next app; evntx fixed this with a seam provider.

**external**: ["clsx", "tailwind-merge", "class-variance-authority", "@radix-ui/react-slot", "vitest", "@testing-library/react", "vitest-axe"]

### class-merge-cn: cn(): tailwind-merge with custom size, colour and voice groups  [P0/S]

The class-name combiner every component uses, configured so custom text sizes, custom colour tokens and semantic voice utilities do not clobber each other.

**best_of_breed_reason**:
getfit documents the incident and the exact failure; evntx's `extend` approach is safer than `override` because it keeps Tailwind's defaults. The candidate takes evntx's mechanism with getfit's test and size list.

**interface**:
`createCn({textSizes: string[], extraGroups?: Record<string, string[]>, conflicts?: ...}) -> cn`; default `cn(...inputs: ClassValue[]): string`; `textSizesFromScale(scale)` helper reading type-system step names.

**generalization**:
- Generate `textSizes` from type-system's step list so adding a step cannot desync the merge config.
- Use `extendTailwindMerge` (keep defaults), not `override`.
- Voice utilities (display, lbl, fig, font-id) registered with conflict groups against font-size and font-family.

**verification**:
- Unit: for every custom size S and every colour token C, `cn('text-S text-C')` keeps both; `cn('text-sm text-S')` keeps the last.
- Regression: badge `text-[11px]`-equivalent plus colour class renders 11px in a jsdom computed-style fixture.
- `tsc --noEmit` and an import test for server and client components.

**risks**:
- Tailwind version bumps change class group names; pin and test.

**lessons**:
- tailwind-merge treats unknown `text-*` classes as colours or sizes depending on position; unlisted custom sizes silently drop (getfit: 634 badges at 13px not 11px).
- Every new type step or colour token must register in the merge config; generate it from the scale.

**external**: ["tailwind-merge", "clsx"]

### ui-a11y-kit: Accessibility kit: live regions, focus management, skip link, naming helpers  [P0/S]

The shared accessibility plumbing other components depend on: a polite/assertive announcer (clear-then-set), focusHeading and rescue-focus after route or content changes, useReturnFocus, a skip link and landmarks, a 24px target floor, accessible-name helpers, ScrollRegion and VisuallyHidden, plus CSS for focus rings, forced-colors and reduced-motion.

**best_of_breed_reason**:
All the overlay, toast and form candidates need the same four primitives; gmblr's kit is the most complete announcer plus focus management (survey 5/5), and the best parts of the return-focus code are in isw and content-machine. Putting them here avoids five copies of an announcer.

**interface**:
announce(message, politeness); <LiveRegion/>; focusHeading(); useRescueFocus(); useReturnFocus(open, fallbacks); <SkipLink target/>; <VisuallyHidden/>; <ScrollRegion label/>; nameWithCount(label, n); a11y.css (focus ring, forced-colors, reduced-motion, target floor).

**generalization**:
- Live regions created on first import so they exist before first message.
- CSS reads focus-ring and target sizes from tokens-core.

**verification**:
- vitest: announce clears then sets so repeated messages are re-read
- vitest: useReturnFocus uses the fallback list and survives re-renders
- vitest: SkipLink moves focus to main

**lessons**:
- Repeating the same message to a live region is not re-read unless the region is cleared first.
- Focus must move deliberately after route changes and removals (rescue focus).

### ui-conventions-contract: UI conventions contract (rules document plus enforcement rule pack)  [P1/M]

A UI contract of numbered rules, each with a reason and an enforcing check, plus a ready-made rule pack for arch-rules-enforcer. Covers: pages import primitives only from the UI barrel, colours come from tokens (no raw hex), no emoji in source or copy, skeletons rather than spinners for known layouts, status never conveyed by colour alone, requirement ids and internal vocabulary banned from user-facing text, a single Button and Card primitive.

**best_of_breed_reason**:
picasso is the only repo where UI rules are executable. edubuddy and nitksaa state similar rules in prose only, and both drifted (raw hex despite a tokens rule, 366 emoji despite a no-emoji rule), which is the strongest argument for shipping the rule pack with the document.

**interface**:
docs/UI-CONTRACT.md (rules U1..Un: rule, reason, enforced-by), rule-packs/ui.rules.mjs exporting `uiRules({ barrel, tokensGlob, bannedText, allowSpinnerIn })` for arch-rules-enforcer, and prettier/ESLint config snippets. Rules shipped: barrel-only imports, no raw colour literals outside tokens, no emoji, no spinner in listed routes, status components require icon or label, banned ids and vocabulary in string literals and JSX text.

**generalization**:
- Remove brand names and domain vocabulary; the banned-vocabulary list becomes configuration.
- Map colour rules to tokens-core names and the chosen CSS variable prefix.
- Keep every rule's severity configurable and every escape hatch reason-required.
- Document which rules need runtime checks (accessibility) and cross-reference the a11y test tooling in the ui cluster.

**verification**:
- vitest fixtures for each rule: passing and failing tree via arch-rules-enforcer's runRules.
- Smoke: run the rule pack against the template app (exit 0) and a fixture with a raw hex and an emoji (exit 1).
- Review that each rule in the document has an enforced-by reference or is marked manual.

**risks**:
- Overlaps ui and design clusters; this candidate owns only the enforcement and the document.

**lessons**:
- Prose UI rules drift: raw hex despite a tokens rule and 366 emoji despite a no-emoji rule.
- Barrel-only imports keep primitives swappable and make the layer rule testable.
- User-facing language is a contract: requirement ids and internal vocabulary in UI text are defects (picasso).
- Status must never be conveyed by colour alone; make the component API require an icon or label.
- Skeletons for known layouts, spinners only for unknown durations.


## Ledger lessons mapped to this unit (11)

Every lesson below must end up as: a test whose title cites its invariant id (defect), a mutation probe (security severity), or a mapped place (design: AGENT.md gotcha, recipe or backlog entry). `class_hint` is a heuristic; you decide.

- L0330 [defect] (class-merge-cn): tailwind-merge treats unknown `text-*` classes as colours or sizes depending on position; unlisted custom sizes silently drop (getfit: 634 badges at 13px not 11px).
- L0331 [design] (class-merge-cn): Every new type step or colour token must register in the merge config; generate it from the scale.
- L0447 [design] (ui-conventions-contract): Prose UI rules drift: raw hex despite a tokens rule and 366 emoji despite a no-emoji rule.
- L0448 [design] (ui-conventions-contract): Barrel-only imports keep primitives swappable and make the layer rule testable.
- L0449 [design] (ui-conventions-contract): User-facing language is a contract: requirement ids and internal vocabulary in UI text are defects (picasso).
- L0450 [defect] (ui-conventions-contract): Status must never be conveyed by colour alone; make the component API require an icon or label.
- L0451 [design] (ui-conventions-contract): Skeletons for known layouts, spinners only for unknown durations.
- L1106 [defect] (ui-package-scaffold): Without extendTailwindMerge, custom size and label classes are dropped silently when merged (evntx and getfit both hit this).
- L1107 [defect] (ui-package-scaffold): A UI package that imports next/link cannot be reused in a non-Next app; evntx fixed this with a seam provider.
- L1157 [design] (ui-a11y-kit): Repeating the same message to a live region is not re-read unless the region is cleared first.
- L1158 [design] (ui-a11y-kit): Focus must move deliberately after route changes and removals (rescue focus).

## Environment variables

Owned by this unit: none
Used (declare `uses_env`, do not own): none
