// The viewport meta. Without viewport-fit=cover every env(safe-area-inset-*) is 0, so the safe-area kit does nothing.
// Zoom is never limited here (no maximum-scale, no user-scalable=no): people zoom to read.

/** The viewport content every page uses. */
export const VIEWPORT_CONTENT = "width=device-width, initial-scale=1, viewport-fit=cover";

/**
 * A viewport content string with width=device-width and viewport-fit=cover, keeping the other entries as written.
 * @param {string} content
 * @returns {string}
 */
export function withViewportFit(content) {
  /** @type {Map<string, string>} */
  const entries = new Map();
  for (const part of String(content).split(",")) {
    const [rawKey, ...rest] = part.split("=");
    const key = (rawKey ?? "").trim().toLowerCase();
    if (key) entries.set(key, rest.join("=").trim());
  }
  if (!entries.has("width")) entries.set("width", "device-width");
  if (!entries.has("initial-scale")) entries.set("initial-scale", "1");
  entries.set("viewport-fit", "cover");
  return Array.from(entries, ([k, v]) => (v ? `${k}=${v}` : k)).join(", ");
}

/**
 * Make sure the document's viewport meta exists and carries viewport-fit=cover. Returns the content written.
 * Server-rendered apps put VIEWPORT_CONTENT in the HTML instead (a client-side fix comes after the first paint).
 * @param {Document} doc
 * @returns {string}
 */
export function ensureViewportFit(doc) {
  let meta = doc.querySelector('meta[name="viewport"]');
  if (!meta) {
    meta = doc.createElement("meta");
    meta.setAttribute("name", "viewport");
    (doc.head ?? doc.documentElement).appendChild(meta);
  }
  const content = withViewportFit(meta.getAttribute("content") ?? "");
  meta.setAttribute("content", content);
  return content;
}
