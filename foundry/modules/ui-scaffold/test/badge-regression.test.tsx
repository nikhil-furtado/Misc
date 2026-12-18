// @vitest-environment jsdom
import { cleanup, render } from "@testing-library/react";
import { twMerge } from "tailwind-merge";
import { afterEach, describe, expect, it } from "vitest";
import { cn } from "../src/index";

// The stylesheet a badge sees: a base size on the badge, then the type step and the tone utilities.
const CSS = ".badge { font-size: 13px; } .text-step-n2 { font-size: 11px; } .text-critical { color: var(--critical); }";

function Badge({ merge, tone }: { merge: (...c: string[]) => string; tone: string }) {
  return (
    <span data-testid="badge" className={merge("badge", "text-step-n2", tone)}>
      Overdue
    </span>
  );
}

afterEach(() => {
  cleanup();
  document.head.innerHTML = "";
});

describe("badge regression", () => {
  it("[INV-ui-scaffold-4] a badge composing a type step and a tone renders at the step's size in computed style", () => {
    const style = document.createElement("style");
    style.textContent = CSS;
    document.head.appendChild(style);
    const { getByTestId, unmount } = render(<Badge merge={cn} tone="text-critical" />);
    expect(getComputedStyle(getByTestId("badge")).fontSize).toBe("11px");
    expect(getByTestId("badge").className).toBe("badge text-step-n2 text-critical");
    unmount();
    // The incident, reproduced: without the registry the size class is dropped and the badge falls back to 13px.
    const plain = render(<Badge merge={(...c) => twMerge(...c)} tone="text-critical" />);
    expect(getComputedStyle(plain.getByTestId("badge")).fontSize).toBe("13px");
  });
});
