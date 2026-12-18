// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { ComponentProps } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AppLink, useNavigate } from "../src/index";
import { NextLinkProvider } from "../src/next";

const push = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));
vi.mock("next/link", () => ({
  default: ({ prefetch, ...props }: ComponentProps<"a"> & { prefetch?: boolean }) => <a data-framework-link="yes" data-prefetch={String(prefetch)} {...props} />,
}));

afterEach(cleanup);

function Go() {
  const navigate = useNavigate();
  return (
    <button type="button" onClick={() => navigate("/after")}>
      Go
    </button>
  );
}

describe("the ./next glue entry", () => {
  it("NextLinkProvider puts the framework Link behind AppLink and the router behind useNavigate", () => {
    render(
      <NextLinkProvider>
        <AppLink href="/reports" prefetch={false}>
          Reports
        </AppLink>
        <AppLink href="/people">People</AppLink>
        <Go />
      </NextLinkProvider>,
    );
    expect(screen.getByRole("link", { name: "Reports" }).getAttribute("data-framework-link")).toBe("yes");
    expect(screen.getByRole("link", { name: "Reports" }).getAttribute("data-prefetch")).toBe("false");
    expect(screen.getByRole("link", { name: "People" }).getAttribute("data-prefetch")).toBe("undefined");
    fireEvent.click(screen.getByRole("button", { name: "Go" }));
    expect(push).toHaveBeenCalledWith("/after");
  });
});
