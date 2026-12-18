// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { ScrollRegion, SkipLink, VisuallyHidden } from "../src/index";

afterEach(cleanup);

describe("landmarks", () => {
  it("[INV-ui-scaffold-10] SkipLink moves focus to main", () => {
    render(
      <>
        <SkipLink />
        <nav aria-label="Primary">
          <a href="/a">A</a>
        </nav>
        <main id="main">
          <h1>Title</h1>
        </main>
      </>,
    );
    const link = screen.getByRole("link", { name: "Skip to main content" });
    expect(link.getAttribute("href")).toBe("#main");
    const notPrevented = fireEvent.click(link);
    expect(notPrevented).toBe(false);
    expect(document.activeElement).toBe(screen.getByRole("main"));
    expect(screen.getByRole("main").getAttribute("tabindex")).toBe("-1");
  });

  it("SkipLink with a missing target leaves the browser's default jump alone", () => {
    render(<SkipLink target="nowhere">Skip</SkipLink>);
    expect(fireEvent.click(screen.getByRole("link", { name: "Skip" }))).toBe(true);
  });

  it("ScrollRegion is a named, keyboard-reachable region and VisuallyHidden is screen-reader text (U16)", () => {
    render(
      <ScrollRegion label="Monthly figures" className="max-w-[40ch]">
        <p>
          Wide <VisuallyHidden>table</VisuallyHidden>
        </p>
      </ScrollRegion>,
    );
    const region = screen.getByRole("region", { name: "Monthly figures" });
    expect(region.tabIndex).toBe(0);
    expect(region.className).toBe("overflow-auto max-w-[40ch]");
    expect(screen.getByText("table").className).toBe("sr-only");
  });
});
