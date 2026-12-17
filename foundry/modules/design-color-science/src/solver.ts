// Contrast by construction: derive a whole role set for a NEW theme from one or two seed colours, so that every pair of
// a data table (PAIR_RULES) reaches its minimum, by walking colours along OKLCH lightness against the WORST of several
// backgrounds. Deterministic: no clock, no randomness.
import { contrast, mixHex, ratioLabel } from "./contrast";
import { clamp01, oklchToHex } from "./oklab";
import { preferredSide, score, solveTargets, target, type Target } from "./toward";
import { hexOf, hexToOklch, readColor, safeHex } from "./parse";

/** The roles the solver fills, named after the token contract (`secondary*` is a solver extension). */
export const ROLES = [
  "canvas", "surface-1", "surface-2", "surface-inverse", "on-inverse", "ink-1", "ink-2", "line-1", "line-3", "ring",
  "signal", "on-signal", "signal-ink", "secondary", "secondary-ink",
] as const;
export type Role = (typeof ROLES)[number];
export type RoleSet = Record<Role, string>;

/** One row of the pair table: `fg` read on `bg` must reach `min`:1. */
export interface PairRule {
  readonly fg: Role;
  readonly bg: Role;
  readonly min: number;
  readonly purpose: string;
}

const SURFACES = ["canvas", "surface-1", "surface-2"] as const;
const onEverySurface = (fg: Role, min: number, purpose: string): PairRule[] =>
  SURFACES.map((bg) => Object.freeze({ fg, bg, min, purpose }));

/**
 * The default pair table, per mode. Every text and control role is checked on EVERY surface (canvas, cards, stripes),
 * never only on the page colour. Pass your own list to `solvePalette` and `contrastMatrix` to tighten or relax it.
 */
export const PAIR_RULES: readonly PairRule[] = Object.freeze([
  ...onEverySurface("ink-1", 7, "body text"),
  ...onEverySurface("ink-2", 4.5, "secondary and metadata text"),
  ...onEverySurface("signal-ink", 4.5, "the signal colour as text: links, numerals"),
  ...onEverySurface("secondary-ink", 4.5, "the second spot colour as text"),
  ...onEverySurface("line-3", 3, "form control edge (WCAG 1.4.11)"),
  ...onEverySurface("ring", 3, "focus ring"),
  Object.freeze({ fg: "on-signal", bg: "signal", min: 4.5, purpose: "label on a signal fill" } as const),
  Object.freeze({ fg: "on-inverse", bg: "surface-inverse", min: 7, purpose: "text on the inverse band" } as const),
]);

/** A hairline must be visible on the page; it is decoration, so it carries no WCAG minimum of its own. */
const HAIRLINE = 1.2;

type Mode = "light" | "dark";

/** One checked pair: the raw ratio decides `ok`; `label` is the floored reading. */
export interface ContrastRow {
  mode: Mode;
  fg: Role;
  bg: Role;
  fgHex: string;
  bgHex: string;
  ratio: number;
  label: string;
  min: number;
  ok: boolean;
  purpose: string;
}

const isRole = (v: unknown): v is Role => typeof v === "string" && (ROLES as readonly string[]).includes(v);

/** A pair rule as the table needs it: two known roles and a numeric minimum (NaN is kept: it fails every check). */
const isRule = (q: unknown): q is PairRule =>
  typeof q === "object" && q !== null && isRole((q as PairRule).fg) && isRole((q as PairRule).bg) &&
  typeof (q as PairRule).min === "number" && typeof (q as PairRule).purpose === "string";

/** The rules argument as a list: the default table when absent or not a list. */
const rulesOf = (x: unknown): readonly unknown[] => (Array.isArray(x) ? x : PAIR_RULES);

/** A role's colour in a role set: own string properties only, "" otherwise (which measures NaN and fails). */
const roleHex = (roles: unknown, role: Role): string => {
  if (typeof roles !== "object" || roles === null || !Object.hasOwn(roles, role)) return "";
  const v = (roles as Record<string, unknown>)[role];
  return typeof v === "string" ? v : "";
};

/**
 * Every rule of the table measured on a role set: the QA rows and the solver's constraints are the same list. A role
 * that is missing or not a colour measures NaN and fails; an entry of `rules` that is not a pair rule is skipped
 * (solvePalette warns about it).
 */
export function contrastMatrix(roles: RoleSet, opts: { mode?: Mode; rules?: readonly PairRule[] } = {}): ContrastRow[] {
  const o: { mode?: unknown; rules?: unknown } = typeof opts === "object" && opts !== null ? opts : {};
  const mode: Mode = o.mode === "dark" ? "dark" : "light";
  return rulesOf(o.rules).filter(isRule).map((r) => {
    const fgHex = roleHex(roles, r.fg);
    const bgHex = roleHex(roles, r.bg);
    const ratio = contrast(fgHex, bgHex);
    return { mode, fg: r.fg, bg: r.bg, fgHex, bgHex, ratio, label: ratioLabel(ratio), min: r.min, ok: ratio >= r.min, purpose: r.purpose };
  });
}

export interface PaletteSeed {
  /** The signal (action) colour. It is kept exactly; its label and its text twin are solved instead. */
  brand: string;
  /** A second spot colour (defaults to the brand). */
  secondary?: string;
  /** A page colour to start from; it is used for the mode matching its lightness and tinted or shaded if it must be. */
  paper?: string;
  /** Which role sets to derive (default "both"). */
  mode?: "light" | "dark" | "both";
}

export interface SolvedPalette {
  /** True when every rule passes in every derived mode and no input was replaced. */
  ok: boolean;
  roles: { light?: RoleSet; dark?: RoleSet };
  matrix: ContrastRow[];
  /** What moved away from a given colour, and why. */
  notes: string[];
  /** Rules that could not be met and inputs that could not be used. Never empty when `ok` is false. */
  warnings: string[];
}

interface ModeInput {
  mode: Mode;
  brand: string;
  secondary: string;
  paper: string | null;
  rules: readonly PairRule[];
  notes: string[];
}

function solveMode(x: ModeInput): RoleSet {
  const dark = x.mode === "dark";
  const b = hexToOklch(x.brand) ?? { l: 0.5, c: 0, h: 0 };
  const r: Partial<RoleSet> = { signal: x.brand, secondary: x.secondary };
  const note = (role: Role, from: string, to: string, why: string): void => {
    if (from !== to) x.notes.push(`${x.mode} ${role} ${from} -> ${to}: ${why}`);
  };
  // A role's targets: every rule on it whose background already exists, each with its own minimum.
  const targetsOf = (fg: Role): Target[] =>
    x.rules.flatMap((q) => {
      const bg = q.fg === fg ? r[q.bg] : undefined;
      return bg === undefined ? [] : [target(bg, Number.isFinite(q.min) ? Math.min(21, Math.max(1, q.min)) : 21)];
    });
  const solve = (fg: Role, from: string, fallback?: Target[]): string => {
    const own = x.rules.some((q) => q.fg === fg) ? targetsOf(fg) : (fallback ?? []);
    return own.length ? solveTargets(from, own, [preferredSide(own), preferredSide(own) === -1 ? 1 : -1], true) : from;
  };
  const passes = (fg: Role, c: string): boolean => {
    const own = targetsOf(fg);
    return !own.length || score(c, own) >= 1;
  };

  const inkSeed = oklchToHex(dark ? 0.95 : 0.2, Math.min(dark ? 0.012 : 0.02, b.c), b.h);
  // Every background role (page, surfaces, inverse band; the signal and secondary are given) exists before any
  // foreground role is solved, so a rule on any of them is a constraint of that solve, not only a check afterwards.
  const setCanvas = (c: string): void => {
    r.canvas = c;
    r["surface-1"] = mixHex(c, inkSeed, 0.05) ?? c;
    r["surface-2"] = mixHex(c, inkSeed, 0.1) ?? c;
    const cv = hexToOklch(c) ?? { l: 0.5, c: 0, h: 0 };
    r["surface-inverse"] = dark
      ? oklchToHex(Math.max(0.05, cv.l * 0.6), Math.min(cv.c, 0.03), cv.h)
      : oklchToHex(0.2, Math.min(b.c, 0.03), b.h);
  };
  const canvas0 = x.paper ?? oklchToHex(dark ? 0.18 : 0.985, Math.min(dark ? 0.015 : 0.008, b.c), b.h);
  setCanvas(canvas0);
  let ink = solve("ink-1", inkSeed);
  if (!passes("ink-1", ink)) {
    // A mid-tone page cannot carry body text in black or in white: the page becomes a tint (light) or a shade (dark)
    // of itself, as far as it takes. Said in the notes; if no step works, the matrix reports the failure.
    const p = hexToOklch(canvas0) ?? { l: 0.5, c: 0, h: 0 };
    let moved = false;
    for (let k = 1; k <= 84 && !moved; k++) {
      const cand = oklchToHex(clamp01(p.l + (dark ? -1 : 1) * k * 0.012), Math.min(p.c, dark ? 0.04 : 0.05), p.h);
      setCanvas(cand);
      const i2 = solve("ink-1", inkSeed);
      if (passes("ink-1", i2)) {
        note("canvas", canvas0, cand, `body text cannot reach its minimum on a mid-tone page, so the page is a ${dark ? "shade" : "tint"} of it`);
        ink = i2;
        moved = true;
      }
    }
    if (!moved) setCanvas(canvas0);
  }
  const canvas = r.canvas ?? canvas0;
  r["ink-1"] = ink;
  r["ink-2"] = solve("ink-2", mixHex(ink, canvas, 0.4) ?? ink);
  r["line-1"] = solve("line-1", mixHex(canvas, ink, 0.2) ?? ink, [target(canvas, HAIRLINE)]);
  r["line-3"] = solve("line-3", mixHex(canvas, ink, 0.55) ?? ink);
  // the focus ring is the body ink, so it inherits that contrast on every surface it sits on
  r.ring = solve("ring", ink);
  r["on-inverse"] = solve("on-inverse", dark ? ink : canvas);
  const label = contrast(ink, x.brand) >= contrast(canvas, x.brand) ? ink : canvas;
  r["on-signal"] = solve("on-signal", label);
  note("on-signal", label, r["on-signal"], `the label is solved on the signal ${x.brand}, which is kept`);
  r["signal-ink"] = solve("signal-ink", x.brand);
  note("signal-ink", x.brand, r["signal-ink"], "the signal as text on every surface");
  r["secondary-ink"] = solve("secondary-ink", x.secondary);
  note("secondary-ink", x.secondary, r["secondary-ink"], "the second spot colour as text on every surface");
  const out = {} as RoleSet;
  for (const role of ROLES) out[role] = r[role] ?? ink;
  return out;
}

const describe = (v: unknown): string => (typeof v === "string" ? JSON.stringify(v.slice(0, 40)) : typeof v);

/**
 * A complete role set for a NEW theme from a seed, per mode. What is SOLVED: every rule of `rules` (default
 * PAIR_RULES) whose foreground is a solved role (ink-1, ink-2, line-1, line-3, ring, on-inverse, on-signal,
 * signal-ink, secondary-ink) and whose background is a background role (canvas, surface-1, surface-2,
 * surface-inverse, signal, secondary): all of a role's rules are met together, each with its own minimum, searching
 * darker and lighter along the role's lightness line, whenever a colour on that line meets them all. What is only
 * CHECKED: rules whose foreground is a background role (the signal and secondary are kept, the page and surfaces are
 * derived) and rules whose background is another foreground role. Every failure and every unusable input (including
 * a translucent seed and an entry of `rules` that is not a pair rule) is a warning and makes `ok` false, never a
 * silent pass. Never throws.
 */
export function solvePalette(seed: PaletteSeed, opts: { rules?: readonly PairRule[] } = {}): SolvedPalette {
  const notes: string[] = [];
  const warnings: string[] = [];
  const s: Partial<Record<keyof PaletteSeed, unknown>> = typeof seed === "object" && seed !== null ? seed : {};
  const o: { rules?: unknown } = typeof opts === "object" && opts !== null ? opts : {};
  const given = rulesOf(o.rules);
  const rules = given.filter(isRule);
  given.forEach((q, i) => {
    if (!isRule(q)) warnings.push(`rule ${i} is not a pair rule ({ fg, bg, min, purpose } with two known roles); it is not checked`);
  });
  for (const k of ["brand", "secondary", "paper"] as const) {
    const a = readColor(s[k])?.a ?? 1;
    if (a < 1) warnings.push(`${k} ${describe(s[k])} is translucent (alpha ${Number(a.toFixed(3))}); it is used as opaque`);
  }
  let brand = hexOf(s.brand);
  if (brand === null) {
    warnings.push(`brand ${describe(s.brand)} is not a colour; a neutral grey stands in`);
    brand = "#808080";
  }
  let secondary = s.secondary === undefined ? brand : hexOf(s.secondary);
  if (secondary === null) {
    warnings.push(`secondary ${describe(s.secondary)} is not a colour; the brand stands in`);
    secondary = brand;
  }
  let mode: "light" | "dark" | "both" = "both";
  if (s.mode === "light" || s.mode === "dark" || s.mode === "both") mode = s.mode;
  else if (s.mode !== undefined) warnings.push(`mode ${describe(s.mode)} is not light, dark or both; both are derived`);
  const modes: Mode[] = mode === "both" ? ["light", "dark"] : [mode];
  let paper: { hex: string; mode: Mode } | null = null;
  if (s.paper !== undefined) {
    const hex = hexOf(s.paper);
    const lch = hex === null ? null : hexToOklch(hex);
    if (hex === null || lch === null) warnings.push(`paper ${describe(s.paper)} is not a colour; the page is derived`);
    else paper = { hex, mode: lch.l < 0.55 ? "dark" : "light" };
    if (paper && !modes.includes(paper.mode)) warnings.push(`paper ${paper.hex} is a ${paper.mode} page; it is not used for the ${modes.join(" and ")} mode`);
  }
  const roles: SolvedPalette["roles"] = {};
  const matrix: ContrastRow[] = [];
  for (const m of modes) {
    const set = solveMode({ mode: m, brand, secondary, paper: paper?.mode === m ? paper.hex : null, rules, notes });
    roles[m] = set;
    for (const row of contrastMatrix(set, { mode: m, rules })) {
      matrix.push(row);
      if (!row.ok) warnings.push(`${m}: ${row.fg} on ${row.bg} is ${row.label}:1, ${row.min}:1 is needed (${row.purpose})`);
    }
  }
  return { ok: warnings.length === 0, roles, matrix, notes, warnings };
}

export type Tone = "canvas" | "surface" | "inverse" | "signal";
type Slot = "bg" | "fg" | "fg2" | "line" | "pop" | "poptext" | "ctl" | "focus";

const all = (role: Role, bg: Role): Record<Slot, Role> =>
  ({ bg, fg: role, fg2: role, line: role, pop: role, poptext: role, ctl: role, focus: role });

/** Which role each slot of a section tone reads. The focus slot is always the tone's text colour. */
const TONE_ROLES: Readonly<Record<Tone, Readonly<Record<Slot, Role>>>> = {
  canvas: { bg: "canvas", fg: "ink-1", fg2: "ink-2", line: "line-1", pop: "signal", poptext: "signal-ink", ctl: "line-3", focus: "ink-1" },
  surface: { bg: "surface-1", fg: "ink-1", fg2: "ink-2", line: "line-1", pop: "signal", poptext: "signal-ink", ctl: "line-3", focus: "ink-1" },
  inverse: all("on-inverse", "surface-inverse"),
  signal: all("on-signal", "signal"),
};

/**
 * The colours a section switches with `data-tone`: bg, fg, fg2, line, pop, poptext, ctl, focus, each as '#RRGGBB'
 * (safe for an inline style). A renderer reads these slots and never names a role, so it cannot pick a pair the
 * matrix did not check. An unknown tone reads as canvas; null when a slot's role is not a #RGB or #RRGGBB colour.
 */
export function toneVars(roles: RoleSet, tone: Tone): Record<Slot, string> | null {
  const map = Object.hasOwn(TONE_ROLES, tone) ? TONE_ROLES[tone] : TONE_ROLES.canvas;
  const out = {} as Record<Slot, string>;
  for (const [slot, role] of Object.entries(map) as [Slot, Role][]) {
    const hex = safeHex(roleHex(roles, role));
    if (hex === null) return null;
    out[slot] = hex;
  }
  return out;
}

/**
 * One mode's role set as DTCG colour tokens (`{ color: { canvas: { $type: "color", $value: "#RRGGBB" } } }`), the
 * interchange shape the token build reads. Null when any role is not a colour (nothing is replaced silently).
 */
export function toDtcg(roles: RoleSet): { color: Record<Role, { $type: "color"; $value: string }> } | null {
  const color = {} as Record<Role, { $type: "color"; $value: string }>;
  for (const role of ROLES) {
    const hex = hexOf(roleHex(roles, role));
    if (hex === null) return null;
    color[role] = { $type: "color", $value: hex };
  }
  return { color };
}
