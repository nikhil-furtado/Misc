// The data tables that ride on the contract: `PAIRS` (every text, mark and control pair the UI relies on, with its
// WCAG 2 minimum) and `VIZ_RULES` (how far apart chart slots must stay). Gates read the tables; nothing hard-codes a
// pair elsewhere. Rows are additive only after the contract freeze.
import { STATE_TONES, type TokenRole } from "./roles";

/** One contrast requirement: `fg` drawn on `bg` must reach `min`:1 in every declared mode. */
export interface PairRow {
  readonly fg: TokenRole;
  readonly bg: TokenRole;
  readonly min: 3 | 4.5 | 7;
  readonly purpose: string;
  /** Set on the rows that pin a historic regression, so a report can name it. */
  readonly regression?: string;
}

/** The surfaces text may sit on. */
export const TEXT_SURFACES = ["canvas", "surface-1", "surface-2", "surface-3", "surface-sunken"] as const satisfies readonly TokenRole[];

const row = (fg: TokenRole, bg: TokenRole, min: PairRow["min"], purpose: string, regression?: string): PairRow =>
  Object.freeze(regression === undefined ? { fg, bg, min, purpose } : { fg, bg, min, purpose, regression });

const VIZ_SLOTS = ["viz-1", "viz-2", "viz-3", "viz-4", "viz-5", "viz-6", "viz-7", "viz-8"] as const satisfies readonly TokenRole[];

/** The pairs table of contract v1. */
export const PAIRS: readonly PairRow[] = Object.freeze([
  ...TEXT_SURFACES.flatMap((s) => [
    row("ink-1", s, 7, `body text on ${s}`),
    row("ink-2", s, 4.5, `secondary text on ${s}`),
    row("ink-3", s, 4.5, `metadata on ${s}`),
  ]),
  ...STATE_TONES.flatMap((t) => [
    row("ink-1", `${t}-wash`, 4.5, `text inside a ${t} row`),
    row("ink-3", `${t}-wash`, 4.5, `detail inside a ${t} row`),
  ]),
  ...(["canvas", "surface-1", "surface-2", "surface-3"] as const).map((s) => row("signal-ink", s, 4.5, `the signal as text (links) on ${s}`)),
  row("signal-ink", "signal-wash", 4.5, "signal text on a selected wash"),
  row("ink-1", "signal-wash", 7, "body text on a selected wash or the atmosphere"),
  row("on-signal", "signal", 4.5, "primary button label"),
  row("on-signal", "signal-hover", 4.5, "primary button label on hover"),
  row("on-signal", "signal-press", 4.5, "primary button label while pressed"),
  row("signal", "canvas", 3, "primary fill against the page (1.4.11)"),
  row("signal-edge", "canvas", 3, "active tab or nav indicator"),
  row("signal-edge", "surface-3", 3, "selection bar on a selected row"),
  row("ring", "canvas", 3, "focus ring on the page"),
  row("ring", "surface-1", 3, "focus ring on a field or card"),
  row("ring", "surface-2", 3, "focus ring on a hovered row"),
  row("ring", "surface-3", 3, "focus ring on a selected or raised surface", "focus-ring-on-raised-surface"),
  row("line-3", "canvas", 3, "control edge on the page (1.4.11)"),
  row("line-3", "surface-1", 3, "control edge on a field"),
  row("line-3", "surface-2", 3, "control edge on a hovered row"),
  row("line-ink", "canvas", 3, "datum rule and totals line"),
  row("on-inverse", "surface-inverse", 7, "toast and tooltip text"),
  ...STATE_TONES.flatMap((t) => [
    row(t, "canvas", 4.5, `${t} text on the page`),
    row(t, "surface-1", 4.5, `${t} text on a card`),
    row(t, `${t}-wash`, 4.5, `${t} text on its wash`),
    row(`${t}-mark`, "canvas", 3, `${t} glyph or bar on the page`),
    row(`${t}-mark`, "surface-1", 3, `${t} glyph or bar on a card`),
    row("on-state", t, 4.5, `label on a filled ${t} control`),
  ]),
  ...VIZ_SLOTS.flatMap((v) => [
    row(v, "canvas", 3, `${v} mark on the page`),
    row(v, "surface-1", 3, `${v} mark on a card`, "viz-mark-on-card"),
  ]),
  row("viz-axis", "canvas", 3, "chart baseline"),
  row("viz-div-neg", "canvas", 3, "diverging negative mark"),
  row("viz-div-pos", "canvas", 3, "diverging positive mark"),
]);

/** Text that sits on `.glass` must reach this over the worst backdrop the glass can cover. */
export const GLASS_TEXT: readonly { readonly fg: TokenRole; readonly min: 4.5 }[] = Object.freeze([
  Object.freeze({ fg: "ink-1", min: 4.5 } as const),
  Object.freeze({ fg: "ink-2", min: 4.5 } as const),
]);

/** Chart slot rules. Colour distances are CIEDE2000; `cvd` covers protan, deutan and tritan simulation (severity 1). */
export const VIZ_RULES = Object.freeze({
  /** Fixed slot order; series take slots in this order and never cycle. */
  slotOrder: VIZ_SLOTS,
  /** A ninth series folds into "Other" (context colour); slots never repeat. */
  maxSeries: 8,
  /** Adjacent slots (i, i + 1) under normal vision. */
  minDeltaEAdjacent: 20,
  /** Adjacent slots under each colour-vision deficiency. */
  minDeltaECvdAdjacent: 12,
  /** All-pairs forms (scatter, small multiples) use at most this many slots, and those must clear minDeltaECvdAdjacent pairwise under every vision. */
  allPairsMaxSeries: 3,
  /** More series than this need direct labels (or a table twin); a legend alone is not enough. */
  maxSeriesWithoutDirectLabels: 4,
  /** No slot may sit within this many degrees of a chromatic signal's hue, so data never reads as "act". */
  signalHueGapDegrees: 20,
  /** Saturation below this (HSL) counts as achromatic: no hue to keep away from. */
  achromaticSaturation: 0.12,
});

/** The historic regressions, each pinned by named data so a gate report can say which one came back. */
export const REGRESSIONS = Object.freeze({
  "viz-mark-on-card": "A chart colour passed on the page and failed on a card; every slot is checked on surface-1 too.",
  "viz-signal-hue": "The signal (action) hue appeared as a chart series and read as 'act'; slots keep a hue gap from it.",
  "focus-ring-on-raised-surface": "The focus ring vanished on raised surfaces; it is checked on surface-3 (its CSS half, the unlayered :focus-visible rule, is design-base-css).",
});
