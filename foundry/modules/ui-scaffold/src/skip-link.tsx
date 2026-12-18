"use client";
// The skip link: the first focusable element of the page, visible when focused, moving focus to the main landmark.
import type { MouseEvent, ReactNode } from "react";
import { cn } from "./cn";
import { focusElement } from "./focus";

/** A link to `#<target>` that focuses the target element (tabindex -1 is added when needed). */
export function SkipLink({ target = "main", children = "Skip to main content", className }: { target?: string; children?: ReactNode; className?: string }) {
  const onClick = (e: MouseEvent<HTMLAnchorElement>): void => {
    const el = document.getElementById(target);
    if (!el) return;
    e.preventDefault();
    focusElement(el);
    el.scrollIntoView?.({ block: "start" });
  };
  return (
    <a href={`#${target}`} data-slot="skip-link" className={cn("skip-link sr-only focus:not-sr-only", className)} onClick={onClick}>
      {children}
    </a>
  );
}
