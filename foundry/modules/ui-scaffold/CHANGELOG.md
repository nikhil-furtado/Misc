# Changelog

## 0.1.0

- [feat] First release. `cn()` with the token contract registered (type steps, roles, aliases, spacing, radius,
  shadow, font) and `createCn()` for other scales; the link seam (`LinkProvider`, `AppLink`, `useNavigate`) with a
  separate `./next` adapter; `announce` and `LiveRegion`; focus helpers and hooks (`focusHeading`, `useReturnFocus`,
  `useRescueFocus`, `useRovingTabIndex`); `SkipLink`, `VisuallyHidden`, `ScrollRegion`; `css/a11y.css`; the UI
  conventions contract (`docs/UI-CONTRACT.md`) and its rule pack (`rule-packs/ui.rules.mjs`).

### Fixed (verify round 1)

- [fix] `useReturnFocus` reads the focused element during the render in which `open` turns true, so an autoFocus
  field or a child that focuses in a layout effect is no longer saved as the trigger.
- [fix] `barrel-imports` resolves relative, root-relative and src-rooted specifiers against the file, reads
  `require()` and dynamic imports, and checks every import on a line; the ESLint snippet catches the relative form.
- [fix] The rule pack's lexer counts the newline after an unclosed quote; every pattern is linear in the line length;
  `status-needs-label` reads the whole opening tag (braces, quoted `>`, empty bodies, spreads); text rules skip tests
  and specimens by default (`textIgnore`); fragment links and id selectors are not colours, while named colours,
  `bg-white`/`text-black` and bare dingbat pictographs are caught; hatches count only in comments, and a hatch for a
  rule switched off is not unused.
- [fix] `createCn` refuses a colour named like another utility (`lg`, `base`, `2`, `none`, `cover`).
- [feat] `ANNOUNCE_DELAY_MS` and `RovingOptions` are exported; roving tabindex takes `dir: "rtl"`.
