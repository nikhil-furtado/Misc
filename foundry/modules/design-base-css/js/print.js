// Print in the light scope. print.css declares no colour token (the contrast gate measures every token), so a page in
// dark mode would print dark surfaces; this switches <html> to the light scope for the print and back afterwards.
import { globalWindow } from "./motion.js";

/** @typedef {import("./motion.js").WindowLike} WindowLike */

/**
 * Listen for beforeprint / afterprint. Returns a function that removes the listeners.
 * @param {WindowLike} [win]
 * @returns {() => void}
 */
export function printInLight(win = globalWindow()) {
  const doc = win.document;
  if (!doc || typeof win.addEventListener !== "function") return () => {};
  const root = doc.documentElement;
  /** @type {{ mode: string | null, dark: boolean } | null} */
  let saved = null;
  const before = () => {
    if (saved) return;
    saved = { mode: root.getAttribute("data-mode"), dark: root.classList.contains("dark") };
    root.classList.remove("dark");
    root.setAttribute("data-mode", "light");
  };
  const after = () => {
    if (!saved) return;
    if (saved.mode === null) root.removeAttribute("data-mode");
    else root.setAttribute("data-mode", saved.mode);
    if (saved.dark) root.classList.add("dark");
    saved = null;
  };
  win.addEventListener("beforeprint", before);
  win.addEventListener("afterprint", after);
  return () => {
    win.removeEventListener?.("beforeprint", before);
    win.removeEventListener?.("afterprint", after);
  };
}
