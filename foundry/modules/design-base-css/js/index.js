// design-base-css: vanilla helpers for the base layer. No dependencies, no framework; each takes its window or
// document as a parameter. Import from "<module>/js/index.js" in a browser module script or a bundler.
export {
  DURATION,
  EASE,
  MOTION_LEVELS,
  MOTION_STORAGE_KEY,
  easeCss,
  globalWindow,
  resolveMotion,
  prefersReducedMotion,
  readStoredMotion,
  applyMotion,
  currentMotion,
  initMotion,
  setMotionPreference,
  countUp,
} from "./motion.js";
export { observeReveal, staggerIndex } from "./reveal.js";
export { focusTarget, initSkipLinks } from "./skip-link.js";
export { VIEWPORT_CONTENT, withViewportFit, ensureViewportFit } from "./viewport.js";
export { printInLight } from "./print.js";
