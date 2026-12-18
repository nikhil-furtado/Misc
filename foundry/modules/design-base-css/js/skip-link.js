// Skip links: a click (or Enter) on a.fd-skip-link moves focus to its target, so the next Tab continues from the main
// content. Browsers scroll to a fragment but do not always move focus to an element that is not focusable.

/**
 * Focus an element that may not be focusable: give it tabindex="-1" for the moment and take it away on blur, so it
 * does not become a Tab stop. Returns false when the element cannot take focus at all.
 * @param {HTMLElement} el
 * @returns {boolean}
 */
export function focusTarget(el) {
  el.focus();
  if (el.ownerDocument.activeElement === el) return true;
  // Not focusable on its own (a <main>, a heading): a temporary tabindex, removed again on blur.
  if (!el.hasAttribute("tabindex")) {
    el.setAttribute("tabindex", "-1");
    el.addEventListener("blur", () => el.removeAttribute("tabindex"), { once: true });
  }
  el.focus();
  return el.ownerDocument.activeElement === el;
}

/**
 * Handle every skip link of the document (a.fd-skip-link or a[data-skip-link], href="#<id>"; the convention is
 * href="#main" on the page's <main id="main">). A link whose target does not exist is left to the browser.
 * @param {Document} doc
 * @returns {() => void} removes the listener
 */
export function initSkipLinks(doc) {
  /** @param {Event} event */
  const onClick = (event) => {
    const t = event.target;
    const link = t && typeof (/** @type {Element} */ (t)).closest === "function" ? /** @type {Element} */ (t).closest("a.fd-skip-link, a[data-skip-link]") : null;
    const href = link ? link.getAttribute("href") ?? "" : "";
    if (!href.startsWith("#") || href.length < 2) return;
    let id = href.slice(1);
    try {
      id = decodeURIComponent(id);
    } catch {
      return;
    }
    const target = doc.getElementById(id);
    if (!target) return;
    event.preventDefault();
    focusTarget(target);
  };
  doc.addEventListener("click", onClick);
  return () => doc.removeEventListener("click", onClick);
}
