// Scroll reveal and stagger indices for the .fd-reveal and .fd-stagger utilities (css/motion.css).
// Progressive enhancement: an element is hidden only once this script marks it pending, so a page without script,
// a crawler or a print is complete. Under "static" no observer is created at all.
import { currentMotion, globalWindow } from "./motion.js";

/** @typedef {import("./motion.js").WindowLike} WindowLike */

/** @param {Element} el */
const show = (el) => el.setAttribute("data-reveal", "shown");

/**
 * Reveal each matching element the first time it scrolls into view. Returns a dispose function that disconnects the
 * observer and shows everything still pending (so nothing can stay hidden after a route change).
 * Under "static" motion, or without IntersectionObserver, everything is shown at once and no observer is created.
 * @param {ParentNode} root where to look (a document or a container)
 * @param {{ selector?: string, threshold?: number, rootMargin?: string, win?: WindowLike }} [opts]
 * @returns {() => void}
 */
export function observeReveal(root, opts = {}) {
  const { selector = ".fd-reveal", threshold = 0.15, rootMargin = "0px 0px -10% 0px", win = globalWindow() } = opts;
  const els = Array.from(root.querySelectorAll(selector));
  const IO = win.IntersectionObserver;
  if (currentMotion(win) === "static" || typeof IO !== "function") {
    els.forEach(show);
    return () => {};
  }
  const io = new IO(
    (entries, observer) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        show(entry.target);
        observer.unobserve(entry.target);
      }
    },
    { threshold, rootMargin },
  );
  for (const el of els) {
    if (el.getAttribute("data-reveal") === "shown") continue;
    el.setAttribute("data-reveal", "pending");
    io.observe(el);
  }
  return () => {
    io.disconnect();
    for (const el of els) if (el.getAttribute("data-reveal") === "pending") show(el);
  };
}

/**
 * Number the children of each .fd-stagger container (--fd-i: 0, 1, 2 ...) so the CSS delays them one after another.
 * The CSS caps the delay at --fd-stagger-max steps, so a long list does not keep its last items waiting.
 * @param {ParentNode} root
 * @param {{ selector?: string }} [opts]
 * @returns {number} how many children were numbered
 */
export function staggerIndex(root, { selector = ".fd-stagger" } = {}) {
  let n = 0;
  for (const container of Array.from(root.querySelectorAll(selector))) {
    Array.from(container.children).forEach((child, i) => {
      const style = /** @type {Partial<ElementCSSInlineStyle>} */ (child).style;
      if (style) style.setProperty("--fd-i", String(i));
      n += 1;
    });
  }
  return n;
}
