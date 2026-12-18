// Server-safe a11y parts: text for screen readers only, and a keyboard-scrollable region with a name.
import type { ComponentProps } from "react";
import { cn } from "./cn";

/** Text read by screen readers and hidden visually (Tailwind's sr-only). */
export function VisuallyHidden({ className, ...props }: ComponentProps<"span">) {
  return <span data-slot="visually-hidden" className={cn("sr-only", className)} {...props} />;
}

/**
 * A scrollable region a keyboard can reach and a screen reader can name: role region, an aria-label, tabIndex 0.
 * Wrap wide tables and code blocks in it so the page body never scrolls sideways.
 */
export function ScrollRegion({ label, className, ...props }: Omit<ComponentProps<"div">, "role" | "tabIndex" | "aria-label"> & { label: string }) {
  return <div role="region" aria-label={label} tabIndex={0} data-slot="scroll-region" className={cn("overflow-auto", className)} {...props} />;
}
