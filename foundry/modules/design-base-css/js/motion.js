// Motion constants and the three-level motion preference (full, reduced, static), vanilla and dependency-free.
// The constants equal the CSS custom properties (css/motion.css and the token contract); a test parses both.
// Everything that touches the page takes its window or document as a parameter, so it runs in tests and workers.

/** Durations in milliseconds. fast/base/slow are the contract's --duration-*; the rest are --fd-duration-* and --fd-stagger-step. */
export const DURATION = Object.freeze({
  fast: 120,
  base: 200,
  slow: 320,
  reveal: 520,
  reduced: 150,
  shimmer: 1400,
  pulse: 2000,
  marquee: 40000,
  staggerStep: 50,
});

/** Cubic-bezier control points (for a JS animation library). standard/emphasis are the contract's --ease-*; outExpo is --fd-ease-out-expo. */
export const EASE = Object.freeze({
  standard: Object.freeze([0.2, 0, 0, 1]),
  emphasis: Object.freeze([0.05, 0.7, 0.1, 1]),
  outExpo: Object.freeze([0.16, 1, 0.3, 1]),
});

/** @typedef {"full" | "reduced" | "static"} MotionLevel */
/**
 * The parts of a window this module reads; every one may be missing (a worker, a test, an old engine).
 * @typedef {{
 *   document?: Document,
 *   matchMedia?: (query: string) => MediaQueryList,
 *   localStorage?: Storage,
 *   requestAnimationFrame?: (cb: (now: number) => void) => number,
 *   cancelAnimationFrame?: (id: number) => void,
 *   IntersectionObserver?: typeof IntersectionObserver,
 *   addEventListener?: (type: string, fn: () => void) => void,
 *   removeEventListener?: (type: string, fn: () => void) => void,
 * }} WindowLike
 */

/** The global window as a WindowLike (undefined members where there is no DOM). */
export const globalWindow = () => /** @type {WindowLike} */ (/** @type {unknown} */ (globalThis));

/** The levels, mildest last. */
export const MOTION_LEVELS = /** @type {readonly MotionLevel[]} */ (Object.freeze(["full", "reduced", "static"]));

/** The localStorage key a stored preference is read from and written to. */
export const MOTION_STORAGE_KEY = "fd-motion";

const REDUCE_QUERY = "(prefers-reduced-motion: reduce)";

/**
 * @param {unknown} value
 * @returns {value is MotionLevel}
 */
const isLevel = (value) => typeof value === "string" && /** @type {readonly string[]} */ (MOTION_LEVELS).includes(value);

/** `cubic-bezier(...)` text of an EASE entry. @param {keyof typeof EASE} name */
export const easeCss = (name) => `cubic-bezier(${EASE[name].join(", ")})`;

/**
 * The level to apply. The OS setting caps a stored "full" at "reduced"; "static" stays static; anything unknown or
 * missing counts as "full" (then capped by the OS).
 * @param {unknown} stored
 * @param {boolean} osReduced
 * @returns {MotionLevel}
 */
export function resolveMotion(stored, osReduced) {
  const level = isLevel(stored) ? stored : "full";
  return osReduced && level === "full" ? "reduced" : level;
}

/**
 * True when the OS asks for reduced motion. No matchMedia (an old engine, a test) reads as no preference.
 * @param {WindowLike} [win]
 */
export function prefersReducedMotion(win = globalWindow()) {
  try {
    return typeof win.matchMedia === "function" && win.matchMedia(REDUCE_QUERY).matches === true;
  } catch {
    return false;
  }
}

/**
 * The stored level, or null (nothing stored, an unknown value, or storage that throws in a private window).
 * @param {{ getItem(key: string): string | null } | null | undefined} storage
 * @param {string} [key]
 * @returns {MotionLevel | null}
 */
export function readStoredMotion(storage, key = MOTION_STORAGE_KEY) {
  try {
    const value = storage ? storage.getItem(key) : null;
    return isLevel(value) ? value : null;
  } catch {
    return null;
  }
}

/**
 * Write the level to <html data-motion>; "full" removes the attribute.
 * @param {{ documentElement: Element }} doc
 * @param {MotionLevel} level
 * @returns {MotionLevel}
 */
export function applyMotion(doc, level) {
  const root = doc.documentElement;
  if (level === "full") root.removeAttribute("data-motion");
  else root.setAttribute("data-motion", level);
  return level;
}

/**
 * The level in effect on a page: <html data-motion>, capped by the OS setting (no document: the OS setting alone).
 * @param {WindowLike} [win]
 * @returns {MotionLevel}
 */
export function currentMotion(win = globalWindow()) {
  const stored = win.document ? win.document.documentElement.getAttribute("data-motion") : null;
  return resolveMotion(stored, prefersReducedMotion(win));
}

/**
 * Apply the stored preference capped by the OS setting, and follow the OS setting while the page is open.
 * Call it before any observer or animation library starts, so "static" short-circuits them.
 * @param {{ win?: WindowLike, key?: string }} [opts]
 * @returns {{ level: MotionLevel, dispose: () => void }}
 */
export function initMotion({ win = globalWindow(), key = MOTION_STORAGE_KEY } = {}) {
  const doc = win.document;
  if (!doc) throw new TypeError("initMotion needs a window with a document");
  /** @type {Storage | null} */
  let storage = null;
  try {
    storage = win.localStorage ?? null;
  } catch {
    storage = null;
  }
  const apply = () => applyMotion(doc, resolveMotion(readStoredMotion(storage, key), prefersReducedMotion(win)));
  const level = apply();
  /** @type {MediaQueryList | null} */
  let media = null;
  try {
    media = typeof win.matchMedia === "function" ? win.matchMedia(REDUCE_QUERY) : null;
  } catch {
    media = null;
  }
  const onChange = () => void apply();
  const list = media;
  if (list && typeof list.addEventListener === "function") list.addEventListener("change", onChange);
  return {
    level,
    dispose: () => {
      if (list && typeof list.removeEventListener === "function") list.removeEventListener("change", onChange);
    },
  };
}

/**
 * Store a level the person chose and apply it (capped by the OS setting). Storage failures are ignored: the page
 * still changes, the choice just does not persist.
 * @param {MotionLevel} level
 * @param {{ win?: WindowLike, key?: string }} [opts]
 * @returns {MotionLevel} the level applied
 */
export function setMotionPreference(level, { win = globalWindow(), key = MOTION_STORAGE_KEY } = {}) {
  if (!isLevel(level)) throw new TypeError("motion level must be full, reduced or static");
  if (!win.document) throw new TypeError("setMotionPreference needs a window with a document");
  try {
    win.localStorage?.setItem(key, level);
  } catch {
    // private mode or a full quota: apply without persisting
  }
  return applyMotion(win.document, resolveMotion(level, prefersReducedMotion(win)));
}

/** Ease-out-expo, close to --fd-ease-out-expo, for frame-by-frame JS. @param {number} t 0..1 */
const outExpo = (t) => (t >= 1 ? 1 : 1 - 2 ** (-10 * t));

/**
 * Count a number up in the element's text. Under "reduced" or "static", or without requestAnimationFrame, the final
 * value is written at once. The final value is always the last text written, also when the returned cancel runs.
 * @param {{ textContent: string | null }} el
 * @param {number} to
 * @param {{ from?: number, duration?: number, format?: (n: number) => string, win?: WindowLike, level?: MotionLevel }} [opts]
 * @returns {() => void} cancel (writes the final value)
 */
export function countUp(el, to, opts = {}) {
  const { from = 0, duration = DURATION.reveal, format = (n) => String(Math.round(n)), win = globalWindow() } = opts;
  if (!Number.isFinite(to) || !Number.isFinite(from)) throw new TypeError("countUp needs finite numbers");
  const finish = () => {
    el.textContent = format(to);
  };
  const level = opts.level ?? currentMotion(win);
  // Bound: a browser's requestAnimationFrame throws when called without its window as `this`.
  const raf = typeof win.requestAnimationFrame === "function" ? win.requestAnimationFrame.bind(win) : null;
  if (level !== "full" || raf === null || !(duration > 0)) {
    finish();
    return () => {};
  }
  let start = -1;
  let frame = 0;
  let done = false;
  /** @param {number} now */
  const step = (now) => {
    if (done) return;
    if (start < 0) start = now;
    const t = Math.min(1, (now - start) / duration);
    if (t >= 1) {
      done = true;
      finish();
      return;
    }
    el.textContent = format(from + (to - from) * outExpo(t));
    frame = raf(step);
  };
  el.textContent = format(from);
  frame = raf(step);
  return () => {
    if (done) return;
    done = true;
    if (typeof win.cancelAnimationFrame === "function") win.cancelAnimationFrame(frame); // a method call keeps `this`
    finish();
  };
}
