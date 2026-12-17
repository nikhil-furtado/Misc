# Changelog

## 0.1.0

- [feat] Parse and convert: `parseColor` (hex 3/4/6/8, rgb()/rgba(), hsl()/hsla() in legacy and modern syntax, oklch(), named basics; null, never a throw), `safeHex` for inline styles, `toHex`, `hexToOklch`, and `oklchToHex` with chroma-reducing gamut mapping.
- [feat] Contrast: WCAG 2 `luminance` and `contrast` (translucent colours composited first), the floored `ratioLabel`, `grade`, `bestInk`, `blendOver` and OKLab `mixHex`; unreadable input gives NaN and fails closed.
- [feat] Science: 11-step `ramp`, `harmony`, CIEDE2000 `deltaE2000` (checked on the 34 Sharma pairs), Machado 2009 `simulateCvd` and `confusablePairs`.
- [feat] Solver: `solvePalette` derives light and dark role sets for a NEW theme where every `PAIR_RULES` pair (injectable) meets its minimum on every surface; `toward` moves one colour against the worst of several backgrounds; `contrastMatrix`, `toneVars` and `toDtcg`.
