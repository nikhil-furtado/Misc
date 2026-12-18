// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { nextRovingIndex, useRovingTabIndex, type RovingOptions, type RovingOrientation } from "../src/index";

afterEach(cleanup);

function Toolbar({ labels, orientation, dir }: { labels: string[]; orientation?: RovingOrientation; dir?: RovingOptions["dir"] }) {
  const { getItemProps } = useRovingTabIndex(labels.length, { ...(orientation ? { orientation } : {}), ...(dir ? { dir } : {}) });
  return (
    <div role="toolbar" aria-label="Tools" dir={dir}>
      {labels.map((l, i) => (
        <button key={l} type="button" {...getItemProps(i)}>
          {l}
        </button>
      ))}
    </div>
  );
}

describe("roving tabindex", () => {
  it("nextRovingIndex moves by arrows per orientation, wraps when looping and answers null for other keys", () => {
    expect(nextRovingIndex(0, "ArrowRight", 3)).toBe(1);
    expect(nextRovingIndex(2, "ArrowRight", 3)).toBe(0);
    expect(nextRovingIndex(0, "ArrowLeft", 3)).toBe(2);
    expect(nextRovingIndex(0, "ArrowLeft", 3, { loop: false })).toBe(0);
    expect(nextRovingIndex(2, "ArrowRight", 3, { loop: false })).toBe(2);
    expect(nextRovingIndex(1, "Home", 3)).toBe(0);
    expect(nextRovingIndex(1, "End", 3)).toBe(2);
    expect(nextRovingIndex(0, "ArrowDown", 3)).toBeNull();
    expect(nextRovingIndex(0, "ArrowDown", 3, { orientation: "vertical" })).toBe(1);
    expect(nextRovingIndex(0, "ArrowRight", 3, { orientation: "vertical" })).toBeNull();
    expect(nextRovingIndex(0, "ArrowUp", 3, { orientation: "both" })).toBe(2);
    expect(nextRovingIndex(0, "Enter", 3)).toBeNull();
    expect(nextRovingIndex(0, "ArrowRight", 0)).toBeNull();
    expect(nextRovingIndex(9, "ArrowRight", 3, { loop: false })).toBe(2);
  });

  it("useRovingTabIndex keeps one tab stop and moves focus with arrows, Home and End", () => {
    render(<Toolbar labels={["Bold", "Italic", "Underline"]} />);
    const [bold, italic, underline] = screen.getAllByRole("button") as [HTMLElement, HTMLElement, HTMLElement];
    expect([bold.tabIndex, italic.tabIndex, underline.tabIndex]).toEqual([0, -1, -1]);
    bold.focus();
    fireEvent.keyDown(bold, { key: "ArrowRight" });
    expect(document.activeElement).toBe(italic);
    expect([bold.tabIndex, italic.tabIndex, underline.tabIndex]).toEqual([-1, 0, -1]);
    fireEvent.keyDown(italic, { key: "End" });
    expect(document.activeElement).toBe(underline);
    fireEvent.keyDown(underline, { key: "ArrowRight" });
    expect(document.activeElement).toBe(bold);
    fireEvent.keyDown(bold, { key: "ArrowDown" });
    expect(document.activeElement).toBe(bold);
  });

  it("mirrors the left and right arrows in a right-to-left group; up, down, Home and End are unchanged", () => {
    expect(nextRovingIndex(0, "ArrowLeft", 3, { dir: "rtl" })).toBe(1);
    expect(nextRovingIndex(0, "ArrowRight", 3, { dir: "rtl" })).toBe(2);
    expect(nextRovingIndex(0, "ArrowLeft", 3, { dir: "rtl", loop: false, orientation: "both" })).toBe(1);
    expect(nextRovingIndex(0, "ArrowDown", 3, { dir: "rtl", orientation: "vertical" })).toBe(1);
    expect(nextRovingIndex(1, "End", 3, { dir: "rtl" })).toBe(2);
    render(<Toolbar labels={["One", "Two", "Three"]} dir="rtl" />);
    const [one, two] = screen.getAllByRole("button") as [HTMLElement, HTMLElement, HTMLElement];
    one.focus();
    fireEvent.keyDown(one, { key: "ArrowLeft" });
    expect(document.activeElement).toBe(two);
    fireEvent.keyDown(two, { key: "ArrowRight" });
    expect(document.activeElement).toBe(one);
  });

  it("follows focus that arrives by click and clamps when items are removed", () => {
    const { rerender } = render(<Toolbar labels={["A", "B", "C"]} orientation="vertical" />);
    const c = screen.getByRole("button", { name: "C" });
    fireEvent.focus(c);
    expect(c.tabIndex).toBe(0);
    rerender(<Toolbar labels={["A", "B"]} orientation="vertical" />);
    expect(screen.getByRole("button", { name: "B" }).tabIndex).toBe(0);
  });
});
