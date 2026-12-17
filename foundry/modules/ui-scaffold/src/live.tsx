// Live regions. Hook-free, so <LiveRegion/> renders on a server and the regions are in the first HTML: a region
// inserted together with its first message is not announced by most screen readers.
//
// announce() clears the region and sets the message on a later tick. Writing the same text twice changes nothing a
// screen reader observes, so a repeated "Saved" would be silent without the clear.

/** How urgently a message interrupts: polite waits for a pause, assertive interrupts. */
export type Politeness = "polite" | "assertive";

/** The element ids of the two regions; mount <LiveRegion/> once per document. */
export const LIVE_REGION_IDS: Readonly<Record<Politeness, string>> = Object.freeze({ polite: "ui-live-polite", assertive: "ui-live-assertive" });

/** Delay between clearing a region and writing the message. */
export const ANNOUNCE_DELAY_MS = 100;

const pending = new Map<Politeness, ReturnType<typeof setTimeout>>();

function regionAttrs(politeness: Politeness) {
  return { id: LIVE_REGION_IDS[politeness], role: politeness === "polite" ? "status" : "alert", "aria-live": politeness, "aria-atomic": "true", className: "sr-only" } as const;
}

function ensureRegion(politeness: Politeness): HTMLElement {
  const found = document.getElementById(LIVE_REGION_IDS[politeness]);
  if (found) return found;
  const el = document.createElement("div");
  const attrs = regionAttrs(politeness);
  el.id = attrs.id;
  el.className = attrs.className;
  el.setAttribute("role", attrs.role);
  el.setAttribute("aria-live", attrs["aria-live"]);
  el.setAttribute("aria-atomic", attrs["aria-atomic"]);
  document.body.appendChild(el);
  return el;
}

/** Announce `message` to screen readers. Clears first, so a repeated message is read again. No-op on a server. */
export function announce(message: string, politeness: Politeness = "polite"): void {
  if (typeof document === "undefined") return;
  const region = ensureRegion(politeness);
  const before = pending.get(politeness);
  if (before !== undefined) clearTimeout(before);
  region.textContent = "";
  pending.set(
    politeness,
    setTimeout(() => {
      pending.delete(politeness);
      (document.getElementById(LIVE_REGION_IDS[politeness]) ?? region).textContent = message;
    }, ANNOUNCE_DELAY_MS),
  );
}

/** The polite and assertive regions announce() writes to. Mount once, near the root of the document. */
export function LiveRegion() {
  return (
    <>
      <div {...regionAttrs("polite")} data-slot="live-region" />
      <div {...regionAttrs("assertive")} data-slot="live-region" />
    </>
  );
}
