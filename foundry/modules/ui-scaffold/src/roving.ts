// Roving tabindex, the pure half: which item an arrow, Home or End key moves to. The hook lives in focus-hooks.tsx.

/** Which arrows move: left/right, up/down, or both. */
export type RovingOrientation = "horizontal" | "vertical" | "both";

const FORWARD: Readonly<Record<RovingOrientation, readonly string[]>> = { horizontal: ["ArrowRight"], vertical: ["ArrowDown"], both: ["ArrowRight", "ArrowDown"] };
const BACK: Readonly<Record<RovingOrientation, readonly string[]>> = { horizontal: ["ArrowLeft"], vertical: ["ArrowUp"], both: ["ArrowLeft", "ArrowUp"] };

/** Reading direction: in "rtl" the left and right arrows swap, so ArrowLeft moves to the next item. */
export type RovingDirection = "ltr" | "rtl";

/** Options of a roving group. Defaults: horizontal, looping, left to right. */
export interface RovingOptions {
  orientation?: RovingOrientation;
  loop?: boolean;
  dir?: RovingDirection;
}

const MIRROR: Readonly<Record<string, string>> = { ArrowLeft: "ArrowRight", ArrowRight: "ArrowLeft" };

/** The index `key` moves to from `current` among `count` items, or null when the key is not a roving key. */
export function nextRovingIndex(current: number, key: string, count: number, options: RovingOptions = {}): number | null {
  if (!Number.isInteger(count) || count < 1) return null;
  const orientation = options.orientation ?? "horizontal";
  const loop = options.loop ?? true;
  const from = Math.min(Math.max(Number.isInteger(current) ? current : 0, 0), count - 1);
  if (key === "Home") return 0;
  if (key === "End") return count - 1;
  const k = options.dir === "rtl" ? (MIRROR[key] ?? key) : key;
  const step = FORWARD[orientation].includes(k) ? 1 : BACK[orientation].includes(k) ? -1 : 0;
  if (step === 0) return null;
  const next = from + step;
  if (next < 0) return loop ? count - 1 : 0;
  if (next >= count) return loop ? 0 : count - 1;
  return next;
}
