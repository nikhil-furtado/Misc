// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AppLink, LinkProvider, useNavigate, type LinkComponentProps } from "../src/index";

afterEach(cleanup);

function RouterLink({ prefetch, ...props }: LinkComponentProps) {
  return <a data-router="yes" data-prefetch={String(prefetch)} {...props} />;
}

function Go({ to }: { to: string }) {
  const navigate = useNavigate();
  return (
    <button type="button" onClick={() => navigate(to)}>
      Go
    </button>
  );
}

describe("link seam", () => {
  it("[INV-ui-scaffold-5] AppLink renders a plain anchor with no provider and the supplied component with one", () => {
    // React writes no unknown boolean attribute, so the DOM alone cannot show prefetch was stripped; React's
    // development warning for one passed through to <a> can.
    const warn = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const { container, unmount } = render(<AppLink href="/reports" prefetch>Reports</AppLink>);
    render(<AppLink href="/other" prefetch={false}>Other</AppLink>);
    expect(warn).not.toHaveBeenCalled();
    warn.mockRestore();
    const plain = container.querySelector("a");
    expect(plain?.getAttribute("href")).toBe("/reports");
    expect(plain?.hasAttribute("data-router")).toBe(false);
    expect(plain?.hasAttribute("prefetch")).toBe(false);
    expect(plain?.getAttribute("data-slot")).toBe("link");
    unmount();
    render(
      <LinkProvider component={RouterLink} navigate={() => undefined}>
        <AppLink href="/people" prefetch={false} className="underline">
          People
        </AppLink>
      </LinkProvider>,
    );
    const routed = screen.getByRole("link", { name: "People" });
    expect(routed.getAttribute("data-router")).toBe("yes");
    expect(routed.getAttribute("data-prefetch")).toBe("false");
    expect(routed.className).toBe("underline");
  });

  it("useNavigate calls the provider's navigate, and falls back to location.assign without one", () => {
    const navigate = vi.fn();
    const { unmount } = render(
      <LinkProvider component={RouterLink} navigate={navigate}>
        <Go to="/settings" />
      </LinkProvider>,
    );
    fireEvent.click(screen.getByRole("button", { name: "Go" }));
    expect(navigate).toHaveBeenCalledWith("/settings");
    unmount();
    render(<Go to="#next-section" />);
    fireEvent.click(screen.getByRole("button", { name: "Go" }));
    expect(window.location.hash).toBe("#next-section");
  });
});
