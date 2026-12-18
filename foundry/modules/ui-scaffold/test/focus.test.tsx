// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { useLayoutEffect, useRef, useState } from "react";
import { afterEach, describe, expect, it } from "vitest";
import { focusElement, focusHeading, isFocusable, resolveTarget, useRescueFocus, useReturnFocus, type FocusTarget } from "../src/index";

afterEach(() => {
  cleanup();
  document.body.innerHTML = "";
});

// A child that takes focus during commit, the way a dialog's first field does.
function FocusOnMount() {
  const ref = useRef<HTMLInputElement>(null);
  useLayoutEffect(() => {
    ref.current?.focus();
  }, []);
  return <input ref={ref} aria-label="Inside" />;
}

type Panel = "plain" | "autofocus" | "layout-effect";

function Dialogish({ fallbacks, hideTrigger = false, panel = "plain" }: { fallbacks: (ref: { current: HTMLElement | null }) => FocusTarget[]; hideTrigger?: boolean; panel?: Panel }) {
  const [open, setOpen] = useState(false);
  const [, setTick] = useState(0);
  const fallback = useRef<HTMLButtonElement>(null);
  useReturnFocus(open, fallbacks(fallback));
  return (
    <main>
      <h1>Page</h1>
      {hideTrigger && open ? null : (
        <button type="button" onClick={() => setOpen(true)}>
          Open
        </button>
      )}
      <button type="button" ref={fallback}>
        Fallback
      </button>
      {open ? (
        <div role="dialog" aria-label="Panel">
          {panel === "plain" ? <input aria-label="Inside" /> : panel === "autofocus" ? <input aria-label="Inside" autoFocus /> : <FocusOnMount />}
          <button type="button" onClick={() => setTick((t) => t + 1)}>
            Rerender
          </button>
          <button type="button" onClick={() => setOpen(false)}>
            Close
          </button>
        </div>
      ) : null}
    </main>
  );
}

describe("focus management", () => {
  it("[INV-ui-scaffold-8] useReturnFocus returns focus to the trigger, survives re-renders and uses the fallback list", () => {
    const first = render(<Dialogish fallbacks={(ref) => ["#missing", ref]} />);
    const open = screen.getByRole("button", { name: "Open" });
    open.focus();
    fireEvent.click(open);
    screen.getByRole("textbox", { name: "Inside" }).focus();
    for (let i = 0; i < 3; i += 1) fireEvent.click(screen.getByRole("button", { name: "Rerender" }));
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "Open" }));
    first.unmount();

    render(<Dialogish hideTrigger fallbacks={(ref) => ["#missing", null, ref]} />);
    screen.getByRole("button", { name: "Open" }).focus();
    fireEvent.click(screen.getByRole("button", { name: "Open" }));
    fireEvent.click(screen.getByRole("button", { name: "Rerender" }));
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "Fallback" }));
  });

  it("[INV-ui-scaffold-8] useReturnFocus returns focus to the trigger when the opened panel focuses itself on commit (autoFocus or a child layout effect)", () => {
    for (const panel of ["autofocus", "layout-effect"] as const) {
      const view = render(<Dialogish panel={panel} fallbacks={() => []} />);
      const open = screen.getByRole("button", { name: "Open" });
      open.focus();
      fireEvent.click(open);
      expect(document.activeElement).toBe(screen.getByRole("textbox", { name: "Inside" }));
      fireEvent.click(screen.getByRole("button", { name: "Rerender" }));
      fireEvent.click(screen.getByRole("button", { name: "Close" }));
      expect(document.activeElement, panel).toBe(screen.getByRole("button", { name: "Open" }));
      view.unmount();
    }
  });

  it("useReturnFocus falls back to the main heading when nothing in the list can take focus", () => {
    render(<Dialogish hideTrigger fallbacks={() => ["#missing"]} />);
    screen.getByRole("button", { name: "Open" }).focus();
    fireEvent.click(screen.getByRole("button", { name: "Open" }));
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    expect(document.activeElement).toBe(screen.getByRole("heading", { name: "Page" }));
    expect(screen.getByRole("heading", { name: "Page" }).getAttribute("tabindex")).toBe("-1");
  });

  it("[INV-ui-scaffold-9] useRescueFocus moves focus to the fallback when the focused element is removed", async () => {
    function List() {
      const [items, setItems] = useState(["One", "Two"]);
      const heading = useRef<HTMLHeadingElement>(null);
      useRescueFocus(heading);
      return (
        <section>
          <h2 ref={heading}>Items</h2>
          {items.map((it) => (
            <button key={it} type="button" onClick={() => setItems((l) => l.filter((x) => x !== it))}>
              Remove {it}
            </button>
          ))}
          <button type="button">Unrelated</button>
        </section>
      );
    }
    render(<List />);
    const two = screen.getByRole("button", { name: "Remove Two" });
    two.focus();
    await act(async () => {
      fireEvent.click(two);
      await Promise.resolve();
    });
    expect(document.activeElement).toBe(screen.getByRole("heading", { name: "Items" }));
    screen.getByRole("button", { name: "Unrelated" }).focus();
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Remove One" }));
      await Promise.resolve();
    });
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "Unrelated" }));
  });

  it("focusHeading prefers the main h1, then main, and adds tabindex -1 only where needed", async () => {
    document.body.innerHTML = '<h1 id="outside">Outside</h1><main id="main"><p>No heading</p></main>';
    focusHeading({ selectors: ["main h1", "main"], sync: true });
    expect(document.activeElement?.id).toBe("main");
    document.body.innerHTML = '<main><h1 id="title">Title</h1></main>';
    focusHeading();
    await new Promise((r) => setTimeout(r, 50));
    expect(document.activeElement?.id).toBe("title");
    const button = document.createElement("button");
    document.body.appendChild(button);
    expect(focusElement(button)).toBe(true);
    expect(button.hasAttribute("tabindex")).toBe(false);
  });

  it("isFocusable refuses disabled, detached, hidden and inert elements; resolveTarget reads selectors and refs", () => {
    document.body.innerHTML = '<button id="a">A</button><button id="b" disabled>B</button><div hidden><button id="c">C</button></div><div inert><button id="d">D</button></div>';
    expect(isFocusable(document.getElementById("a"))).toBe(true);
    expect(isFocusable(document.getElementById("b"))).toBe(false);
    expect(isFocusable(document.getElementById("c"))).toBe(false);
    expect(isFocusable(document.getElementById("d"))).toBe(false);
    expect(isFocusable(document.createElement("button"))).toBe(false);
    expect(isFocusable(null)).toBe(false);
    const a = document.getElementById("a") as HTMLElement;
    expect(resolveTarget("#a")).toBe(a);
    expect(resolveTarget({ current: a })).toBe(a);
    expect(resolveTarget(a)).toBe(a);
    expect(resolveTarget(undefined)).toBeNull();
  });
});
