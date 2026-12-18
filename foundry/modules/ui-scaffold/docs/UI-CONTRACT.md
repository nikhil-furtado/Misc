# UI conventions contract

Numbered rules for every screen built from Foundry ui modules. Each rule line states the rule, why it exists and what
enforces it. `Enforced by:` names a file of this module (a path, optionally `#rule-id` of the rule pack) or the word
`manual` with the reviewer's check. A rule without enforcement drifts: prose-only rules have ended in raw hex despite a
tokens rule and hundreds of emoji despite a no-emoji rule. `test/contract-doc.test.mjs` fails when a rule line lacks
an `Enforced by:` that exists.

## Rules

- **U1** Code outside the primitives directory imports primitives only from the UI barrel, whatever the specifier's shape (alias, relative, src-rooted, require or dynamic import). Why: primitives stay swappable and the layer rule stays testable. Enforced by: rule-packs/ui.rules.mjs#barrel-imports
- **U2** Colours come from tokens: no hex, rgb(), hsl() or oklch() literal, no named colour (red, tomato) and no palette class (bg-blue-500, bg-white) outside token files. Why: a theme or mode switch must reach every pixel. Enforced by: rule-packs/ui.rules.mjs#no-raw-colour
- **U3** No emoji in source or copy. Why: emoji render differently per platform, read badly in screen readers and replace words. Enforced by: rule-packs/ui.rules.mjs#no-emoji
- **U4** A known layout loads with a skeleton of that layout; a spinner only where the duration and shape are unknown, in the paths the app lists. Why: a skeleton keeps the layout still and says what is coming. Enforced by: rule-packs/ui.rules.mjs#no-spinner
- **U5** Status is never conveyed by colour alone: a status component carries a label, an icon or children. Why: colour-blind readers and screen readers get nothing from a hue. Enforced by: rule-packs/ui.rules.mjs#status-needs-label
- **U6** Requirement and invariant ids never reach text a person reads (labels, messages, errors, seeded records). Why: an id is a footnote to a document the reader has never seen; say the rule in words. Comments may keep them. Enforced by: rule-packs/ui.rules.mjs#no-requirement-ids
- **U7** Retired or internal vocabulary never reaches text a person reads; the app lists each word with what to say instead. Why: internal names make sense only to the people who built the app. Enforced by: rule-packs/ui.rules.mjs#banned-vocabulary
- **U8** One Button and one Card, defined only in the primitives directory. Why: a second button drifts in focus ring, size and states. Enforced by: rule-packs/ui.rules.mjs#single-primitive
- **U9** Links and navigation go through AppLink and useNavigate; a ui module never imports the framework's router or link. Why: the module runs in any React app and never pulls a second framework copy. Enforced by: test/boundary.test.ts
- **U10** Classes are merged with cn() built from the token scale; a new type step or colour token is registered by regenerating the scale, never by hand. Why: an unregistered size is read as a colour and silently dropped. Enforced by: test/cn.test.ts
- **U11** Announcements go through announce() and the regions of LiveRegion, mounted once in the root layout. Why: a region inserted with its message is not read, and a repeated message is silent unless the region is cleared first. Enforced by: test/live.test.tsx
- **U12** Focus moves deliberately: to the main heading after a route change, back to the trigger when an overlay closes, and to a named fallback when the focused element is removed. Why: lost focus drops a keyboard user at the top of the page. Enforced by: test/focus.test.tsx
- **U13** Every page starts with a SkipLink to the one main landmark. Why: keyboard users skip repeated navigation. Enforced by: test/landmarks.test.tsx (the link) and manual (one main per page: the axe landmark rules of the kitchen-sink tour)
- **U14** Interactive targets are at least 24 by 24 CSS pixels (`.target-floor` in css/a11y.css). Why: small targets fail pointer users. Enforced by: manual (review the specimen page at 390px)
- **U15** No `dark:` variant in a shared component; roles flip by mode scope. Why: a light island inside a dark page would keep dark styling. Enforced by: manual (the design lint of foundry verify, check C14)
- **U16** Wide content scrolls inside a named ScrollRegion; the page body never scrolls sideways. Why: a sideways-scrolling page hides content and breaks zoom. Enforced by: test/landmarks.test.tsx (the region) and manual (the page at 390px)
- **U17** A control that shows a word and a count is named "word, count" (nameWithCount). Why: browsers drop the space between two nodes and read "All860". Enforced by: test/text.test.ts

## Wiring the rule pack

An architecture test in the app (Vitest), the same shape as any other test:

```ts
import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { runRules, uiRules, formatViolations } from "@/foundry/ui-scaffold/rule-packs/ui.rules.mjs";

const walk = (d: string): string[] => readdirSync(d, { withFileTypes: true })
  .flatMap((e) => (e.isDirectory() ? walk(join(d, e.name)) : [join(d, e.name)]));
const files = walk("src").map((f) => ({ path: relative(".", f), text: readFileSync(f, "utf8") }));
const pack = uiRules({ barrel: "@/components/ui", bannedText: [{ text: "Workspace DNA", say: "Brand profile" }], ignore: ["src/foundry/**"] });
expect(formatViolations(runRules(pack, files))).toBe("");
```

Escape hatch, reason required (eight characters or more), in a comment on the line or the line above:
`// ui-allow: no-spinner upload progress has no known duration`. A hatch that suppresses nothing fails, unless its
rule is switched off with `severity`.

The text rules (U6, U7) skip test and spec files, test folders and specimens by default, because test titles cite
invariant ids on purpose; pass `textIgnore` to change the list. Every other rule reads them.

## Editor configuration snippets

Prettier (`.prettierrc.json`): `{ "semi": true, "singleQuote": false, "trailingComma": "all", "printWidth": 120 }`, with
`prettier-plugin-tailwindcss` where the app pins it, so class order is stable and diffs stay small.

ESLint (flat config), the import half of U1 for editors. The pattern catches the alias, relative and src-rooted forms
of a deep import; require() and dynamic import() are caught by the rule pack only:

```js
{ files: ["src/**/*.{ts,tsx}"], ignores: ["src/components/ui/**"],
  rules: { "no-restricted-imports": ["error", { patterns: [{ regex: "(?:^|/)components/ui/(?!index$)[^/]+", message: "Import from the UI barrel." }] }] } }
```
