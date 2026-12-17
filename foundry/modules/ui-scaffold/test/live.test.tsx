// @vitest-environment jsdom
import { cleanup, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ANNOUNCE_DELAY_MS, LIVE_REGION_IDS, LiveRegion, announce } from "../src/index";

const region = (p: "polite" | "assertive") => document.getElementById(LIVE_REGION_IDS[p]);

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.runOnlyPendingTimers();
  vi.useRealTimers();
  cleanup();
  document.body.innerHTML = "";
});

describe("announce", () => {
  it("[INV-ui-scaffold-7] announce clears the region then sets the message, so a repeated message is read again", () => {
    render(<LiveRegion />);
    announce("Saved");
    expect(region("polite")?.textContent).toBe("");
    vi.advanceTimersByTime(200);
    expect(region("polite")?.textContent).toBe("Saved");
    announce("Saved");
    expect(region("polite")?.textContent).toBe("");
    vi.advanceTimersByTime(200);
    expect(region("polite")?.textContent).toBe("Saved");
  });

  it("[INV-ui-scaffold-7] the message lands exactly ANNOUNCE_DELAY_MS after the clear, never in the same tick", () => {
    expect(ANNOUNCE_DELAY_MS).toBe(100);
    render(<LiveRegion />);
    announce("Saved");
    vi.advanceTimersByTime(ANNOUNCE_DELAY_MS - 1);
    expect(region("polite")?.textContent).toBe("");
    vi.advanceTimersByTime(1);
    expect(region("polite")?.textContent).toBe("Saved");
  });

  it("uses the mounted regions, creates them on first use when none is mounted, and never duplicates an id", () => {
    announce("Created on demand", "assertive");
    expect(region("assertive")?.getAttribute("role")).toBe("alert");
    expect(region("assertive")?.getAttribute("aria-live")).toBe("assertive");
    expect(region("polite")).toBeNull();
    vi.advanceTimersByTime(200);
    expect(region("assertive")?.textContent).toBe("Created on demand");
    document.body.innerHTML = "";
    render(<LiveRegion />);
    announce("One");
    expect(document.querySelectorAll(`#${LIVE_REGION_IDS.polite}`)).toHaveLength(1);
    expect(region("polite")?.getAttribute("role")).toBe("status");
    expect(region("polite")?.getAttribute("aria-atomic")).toBe("true");
  });

  it("a burst of messages lands only the last one, per politeness", () => {
    render(<LiveRegion />);
    announce("First");
    announce("Second");
    announce("Urgent", "assertive");
    vi.advanceTimersByTime(200);
    expect(region("polite")?.textContent).toBe("Second");
    expect(region("assertive")?.textContent).toBe("Urgent");
  });
});
