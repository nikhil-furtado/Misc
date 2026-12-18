"use client";
// Focus management hooks: return focus when an overlay closes, rescue focus when its element disappears, and rove
// a single tab stop through a group of items.
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent } from "react";
import { focusElement, focusHeading, isFocusable, resolveTarget, type FocusTarget } from "./focus";
import { nextRovingIndex, type RovingOptions } from "./roving";

const useIsoLayoutEffect = typeof document === "undefined" ? useEffect : useLayoutEffect;

function focusFirst(targets: readonly FocusTarget[]): void {
  for (const t of targets) {
    const el = resolveTarget(t);
    if (isFocusable(el) && focusElement(el)) return;
  }
  focusHeading({ sync: true });
}

function focusedElement(): HTMLElement | null {
  if (typeof document === "undefined") return null;
  const active = document.activeElement;
  return active instanceof HTMLElement && active !== document.body ? active : null;
}

/**
 * While `open` is true, remember what had focus when it opened; when it turns false, focus that element again, or the
 * first focusable target of `fallbacks`, or the main heading. Re-renders while open (a new `fallbacks` array each time
 * included) never replace the remembered element. Call it in the component that owns `open`.
 */
export function useReturnFocus(open: boolean, fallbacks: readonly FocusTarget[] = []): void {
  const saved = useRef<HTMLElement | null>(null);
  const opening = useRef<HTMLElement | null>(null);
  const wasOpen = useRef(false);
  const latest = useRef(fallbacks);
  // Read during the render in which `open` turns true, before the opened content commits: by the time any effect of
  // this component runs, an autoFocus field or a child's layout effect has already moved focus into the content.
  // Rendering again before the commit reads the same element, so this is safe to repeat.
  if (open && !wasOpen.current) opening.current = focusedElement();
  useIsoLayoutEffect(() => {
    latest.current = fallbacks;
  });
  useIsoLayoutEffect(() => {
    if (open && !wasOpen.current) {
      saved.current = opening.current;
      opening.current = null;
    } else if (!open && wasOpen.current) {
      const target = saved.current;
      saved.current = null;
      focusFirst([target, ...latest.current]);
    }
    wasOpen.current = open;
  }, [open]);
}

/**
 * When the focused element is removed from `root` (the body by default) and focus falls to the body, move it to
 * `fallback`, or to the main heading. Without this a keyboard user lands at the top of the page after a delete.
 */
export function useRescueFocus(fallback?: FocusTarget, root?: { readonly current: HTMLElement | null }): void {
  const latest = useRef(fallback);
  useIsoLayoutEffect(() => {
    latest.current = fallback;
  });
  useEffect(() => {
    const doc = document;
    const scope = root?.current ?? doc.body;
    let last: Element | null = doc.activeElement === doc.body ? null : doc.activeElement;
    const onFocusIn = (e: FocusEvent): void => {
      last = e.target instanceof Element ? e.target : null;
    };
    const observer = new MutationObserver(() => {
      const active = doc.activeElement;
      if (!last || last.isConnected || (active !== null && active !== doc.body)) return;
      last = null;
      focusFirst([latest.current]);
    });
    doc.addEventListener("focusin", onFocusIn);
    observer.observe(scope, { childList: true, subtree: true });
    return () => {
      doc.removeEventListener("focusin", onFocusIn);
      observer.disconnect();
    };
  }, [root]);
}

/** Props for one item of a roving group. */
export interface RovingItemProps {
  tabIndex: 0 | -1;
  ref: (el: HTMLElement | null) => void;
  onKeyDown: (e: KeyboardEvent<HTMLElement>) => void;
  onFocus: () => void;
}

/**
 * One tab stop for `count` items: arrows (per `orientation`; mirrored when `dir` is "rtl"), Home and End move focus;
 * Tab leaves the group. Pass the group's own direction (`dir` of the element or document) for right-to-left layouts.
 */
export function useRovingTabIndex(count: number, options: RovingOptions & { initial?: number } = {}) {
  const [active, setActive] = useState(options.initial ?? 0);
  const items = useRef<(HTMLElement | null)[]>([]);
  const current = count > 0 ? Math.min(Math.max(active, 0), count - 1) : 0;
  const { orientation, loop, dir } = options;
  const getItemProps = useCallback(
    (index: number): RovingItemProps => ({
      tabIndex: index === current ? 0 : -1,
      ref: (el) => {
        items.current[index] = el;
      },
      onFocus: () => setActive(index),
      onKeyDown: (e) => {
        const next = nextRovingIndex(index, e.key, count, { ...(orientation ? { orientation } : {}), ...(loop === undefined ? {} : { loop }), ...(dir ? { dir } : {}) });
        if (next === null) return;
        e.preventDefault();
        setActive(next);
        items.current[next]?.focus();
      },
    }),
    [current, count, orientation, loop, dir],
  );
  return { activeIndex: current, setActiveIndex: setActive, getItemProps };
}
