// ui-scaffold: the base every ui module builds on. Token-aware cn(), the link seam, the accessibility kit and the
// class-variance and Slot re-exports. No next/* here: the framework adapter is the "./next" entry.
export { cn, createCn, textSizesFromScale, CONTRACT_SCALE, VOICE_CONFLICTS } from "./cn";
export type { CnScale, ClassValue } from "./cn";
export { humanize, initials, nameWithCount } from "./text";
export { LinkProvider, AppLink, useNavigate } from "./link";
export type { LinkComponent, LinkComponentProps } from "./link";
export { announce, LiveRegion, LIVE_REGION_IDS, ANNOUNCE_DELAY_MS } from "./live";
export type { Politeness } from "./live";
export { focusHeading, focusElement, isFocusable, resolveTarget } from "./focus";
export type { FocusTarget } from "./focus";
export { nextRovingIndex } from "./roving";
export type { RovingOrientation, RovingOptions } from "./roving";
export { useReturnFocus, useRescueFocus, useRovingTabIndex } from "./focus-hooks";
export type { RovingItemProps } from "./focus-hooks";
export { SkipLink } from "./skip-link";
export { VisuallyHidden, ScrollRegion } from "./regions";
export { Slot } from "@radix-ui/react-slot";
export { cva } from "class-variance-authority";
export type { VariantProps } from "class-variance-authority";
