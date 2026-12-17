// Focus helpers. Plain DOM functions with no React, so they are safe to import anywhere; they do nothing on a server.

/** Something focus can be sent to: a selector, an element, a ref, or nothing. */
export type FocusTarget = string | HTMLElement | { readonly current: HTMLElement | null } | null | undefined;

const NATIVE = /^(?:A|BUTTON|INPUT|SELECT|TEXTAREA|SUMMARY|IFRAME)$/;

/** True when `el` is in the document, not disabled and not inside a hidden or inert subtree. */
export function isFocusable(el: Element | null | undefined): el is HTMLElement {
  if (!el || typeof (el as HTMLElement).focus !== "function" || !el.isConnected) return false;
  if ((el as HTMLButtonElement).disabled === true) return false;
  return el.closest("[hidden],[inert],[aria-hidden='true'],fieldset[disabled]") === null;
}

/** The element a target names, or null. A selector is looked up in `root` (the document by default). */
export function resolveTarget(target: FocusTarget, root?: ParentNode): HTMLElement | null {
  if (target === null || target === undefined) return null;
  if (typeof target === "string") {
    const scope = root ?? (typeof document === "undefined" ? null : document);
    return scope ? scope.querySelector<HTMLElement>(target) : null;
  }
  if ("nodeType" in target) return target;
  return target.current;
}

/** Focus `el`, making a heading or landmark programmatically focusable (tabindex -1) first. */
export function focusElement(el: HTMLElement): boolean {
  const natural = NATIVE.test(el.tagName) && !(el.tagName === "A" && !el.hasAttribute("href"));
  if (!natural && !el.hasAttribute("tabindex")) el.tabIndex = -1;
  el.focus({ preventScroll: true });
  return el.ownerDocument.activeElement === el;
}

/** Where focus goes after a route change or when its element disappears, in order. */
export const HEADING_TARGETS = ["main h1", "[role='main'] h1", "h1", "main", "[role='main']", "#main"] as const;

/**
 * Move focus deliberately to the page's main heading (then main, then #main) after a route or content change.
 * Runs on the next frame so the new content is in place; `sync: true` runs now. Returns nothing on a server.
 */
export function focusHeading(options: { selectors?: readonly string[]; root?: ParentNode; sync?: boolean } = {}): void {
  if (typeof document === "undefined") return;
  const run = (): void => {
    for (const sel of options.selectors ?? HEADING_TARGETS) {
      const el = resolveTarget(sel, options.root);
      if (el && el.isConnected && focusElement(el)) return;
    }
  };
  if (options.sync === true) run();
  else if (typeof requestAnimationFrame === "function") requestAnimationFrame(run);
  else setTimeout(run, 0);
}
