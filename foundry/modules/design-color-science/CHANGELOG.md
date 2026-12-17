# Changelog

## 0.1.0

- [feat] Parse and convert: `parseColor` (hex 3/4/6/8, rgb()/rgba(), hsl()/hsla() in legacy and modern syntax, oklch(), named basics; null, never a throw), `safeHex` for inline styles, `toHex`, `hexToOklch`, and `oklchToHex` with chroma-reducing gamut mapping.
- [feat] Contrast: WCAG 2 `luminance` and `contrast` (translucent colours composited first), the floored `ratioLabel`, `grade`, `bestInk`, `blendOver` and OKLab `mixHex`; unreadable input gives NaN and fails closed.
- [feat] Science: 11-step `ramp`, `harmony`, CIEDE2000 `deltaE2000` (checked on the 34 Sharma pairs), Machado 2009 `simulateCvd` and `confusablePairs`.
- [feat] Solver: `solvePalette` derives light and dark role sets for a NEW theme where every `PAIR_RULES` pair (injectable) meets its minimum on every surface; `toward` moves one colour against the worst of several backgrounds; `contrastMatrix`, `toneVars` and `toDtcg`.
- [fix] `toward` searches darker and lighter and returns the nearest passing colour, so rules that pull a role toward a light page and a dark fill at once are met; the solver gives each rule its own minimum and builds every background role (including the inverse band) before any foreground. The JSDoc and AGENT.md say which rules are solved and which only checked.
- [fix] `safeHex` refusal of interior line breaks is tested and probed (INV-16); INV-13 asserts chroma retention; INV-9 pins mapped colours to the gamut edge; the hairline fallback and ring = ink-1 are asserted.
- [fix] Untyped bad arguments never throw (null options, prototype keys, junk rules and role sets); `confusablePairs` returns null for a bad threshold or vision; a translucent seed or a malformed rule is a warning; `toneVars` returns #RRGGBB slots or null; `ConfusablePair` is exported.
- [test] Ported the 20,000-conversion gamut-mapping performance guard.
