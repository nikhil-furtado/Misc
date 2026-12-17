# Provenance: ui-scaffold

Excluded from copy-in (`files.exclude`); never copied into apps.

## Sources

- evntx `packages/ui/src/lib/utils.ts` Taken: cn() on extendTailwindMerge with `extend` (not `override`), custom size
  and label groups with conflicting groups (the voice mechanism), humanize() and initials(). Not taken: the hard-coded
  token names; the registry is generated from the token contract instead.
- evntx `packages/ui/src/components/link.tsx` Taken: the LinkProvider / AppLink / useNavigate seam so the package never
  imports next/*. Changed: the Next adapter lives in its own `./next` entry, and the plain anchor strips `prefetch`.
- getfit `src/lib/cn.ts` Taken: the incident (badges rendered at 13px instead of 11px because tailwind-merge read an
  unknown `text-*` as a colour and dropped the size) as the regression test, and the list-every-size approach.
- getfit `src/lib/a11y.ts` Taken: nameWithCount and the focusable scroll-region wrapper.
- gmblr `src/App.tsx` Taken: an announcer that makes a repeated message change the region, focusHeading after a route
  change (main h1, else main, tabindex -1, no scroll), and returning focus to the trigger after a control that held it
  leaves (falling back to main). Changed: the source appended a no-break space to a repeat; announce() clears the
  region then sets it after a delay. Generalised into announce/LiveRegion, useReturnFocus with a fallback list, and
  useRescueFocus for any removal.
- picasso `docs/ARCHITECTURE.md`, `src/components/ui/index.ts`, `tests/unit/architecture.test.ts`,
  `src/lib/vocabulary.ts` Taken: the barrel contract, requirement ids out of user-facing text, retired vocabulary as a
  banned list with replacements, and the two shapes that mean "a person reads this" (strings and JSX text).
- edubuddy `CLAUDE.md`, `src/components/ui/index.tsx`, `src/components/charts/index.tsx` Taken: compose from the
  primitives barrel, colours from tokens only, status colour paired with an icon or a word.
- isw `packages/ui/src/components` Taken: keep class recipes (cva) out of "use client" files so server components can
  style links. Not taken: an undeclared dependency in a component (the counter-example behind the import check).
- nitksaa `docs/BUILD-CONVENTIONS.md`, `docs/DECISIONS.md`, `.prettierrc.json` Taken: the UI conventions section shape
  and the formatting snippet in docs/UI-CONTRACT.md.

## Absorbed candidates

- `ui-package-scaffold`: cn(), createCn(), humanize(), initials(), the link seam, Slot and cva re-exports, `./next` entry.
- `class-merge-cn`: the token-generated merge registry, textSizesFromScale(), voices with one-direction conflicts.
- `ui-a11y-kit`: announce, LiveRegion, focusHeading, useRescueFocus, useReturnFocus, SkipLink, VisuallyHidden,
  ScrollRegion, nameWithCount, roving tabindex, css/a11y.css.
- `ui-conventions-contract`: docs/UI-CONTRACT.md (U1 to U17) and rule-packs/ui.rules.mjs.

## Ported tests

| Source test | Status | New test title or reason |
|---|---|---|
| picasso `tests/unit/architecture.test.ts` "6. ui primitives carry no domain knowledge" | changed | "[INV-ui-scaffold-13] barrel-imports: pages import primitives from the barrel only; the primitives directory may import itself" (the layer rule became a configurable rule-pack rule with a passing and a failing fixture) |
| picasso `tests/unit/architecture.test.ts` "6. ui primitives carry no domain knowledge" (relative and require shapes) | changed | "[INV-ui-scaffold-13] barrel-imports resolves relative, src-rooted and require() specifiers and reads every import on a line" (added in verify round 1: the alias form alone let the common relative bypass through) |
| picasso `tests/unit/architecture.test.ts` "never shows a reader a requirement id" | changed | "[INV-ui-scaffold-14] requirement ids and banned words fail in strings and JSX text, never in comments or identifiers" (the id patterns are an option; comments are exempt by the lexer) |
| picasso `tests/unit/architecture.test.ts` "keeps the retired vocabulary out of anything a person reads" | merged | into "[INV-ui-scaffold-14] requirement ids and banned words fail in strings and JSX text, never in comments or identifiers" (the word list is the app's `bannedText` option) |
| picasso `tests/unit/architecture.test.ts` "names a replacement for every word it retires" | changed | `bannedText` entries take `{ text, say }` and the message names the replacement; covered in test/rules.test.ts |
| picasso `tests/unit/architecture.test.ts` rules 1 to 5, 7, 7b (domain purity, provider names, credentials, gates, queries, RLS-free connection) | not portable | product data-layer rules with no UI meaning; the general import-layer check is the gates' own |
| picasso `tests/unit/architecture.test.ts` "no source file is excluded from version control", "every source file git would keep is one git actually has" | not portable | repository hygiene that needs git; the gates' hygiene check owns it |
| picasso `tests/unit/architecture.test.ts` "nobody re-derives what blocks an approval", "blocksApproval counts an unmeasured blocking gate" | not portable | a product approval rule |
| picasso `tests/unit/architecture.test.ts` "asserts no copyright ownership", "does not surface raw volume", "ships none of the refused surfaces" | not portable | product copy decisions; an app adds such words to `bannedText` |

## Deviations

- The brief asks for fixtures run "via arch-rules-enforcer's runRules". That candidate was absorbed into the gates,
  which export no runRules, so the rule pack ships its own pure `runRules(pack, files)` with the same shape.
- The smoke test asks for the template app; no template app exists yet, so the test builds a synthetic clean app tree
  (primitives barrel, page, tokens file) in a temp directory at test time, plus the failing hex and emoji tree.
- Live regions are created by `LiveRegion` or on the first `announce`, never on import.
- Specimens are checked over every theme the contract ships (only the reference theme today) in light and dark.
- No real-browser pass here (no browser installed); jsdom plus axe without colour contrast, as the brief scopes it.
- `useRescueFocus` is new as a hook: the source returned focus by hand in one handler; the hook watches removals.
- The rule pack lives in `rule-packs/` (as the brief names it), which the size check does not count: src plus css is
  612 lines, 999 with the rule pack, both under the 1500 budget.
- Verify round 1: under tailwind-merge 3.7.3 an unregistered name already reads as a colour, so registering an
  accepted colour changes no merge; it is kept as a defence against a narrower default. What the registration can
  change is a name another utility owns (text-lg, border-2), and createCn now refuses those, by comparing merges with
  and without the registration; the refusal test therefore fails if the registration is removed.
- Verify round 1: the ESLint snippet's `no-restricted-imports` pattern does not see `require()` or dynamic `import()`;
  the rule pack covers both, and the document says so.
