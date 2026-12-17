import { describe, expect, it } from "vitest";
import { bestInk, blendOver, contrast, grade, luminance, mixHex, ratioLabel } from "../src/index";
import { mulberry32 } from "./rng";

describe("WCAG 2.x luminance and contrast (published vectors)", () => {
  it("black on white is 21:1, #777 on white 4.48:1, #767676 the lightest grey that passes 4.5:1", () => {
    expect(contrast("#000", "#fff")).toBe(21);
    expect(contrast("#fff", "#000")).toBe(21);
    expect(contrast("#777", "#fff")).toBeCloseTo(4.478, 3);
    expect(contrast("#767676", "#FFFFFF")).toBeGreaterThanOrEqual(4.5);
    expect(contrast("#777777", "#FFFFFF")).toBeLessThan(4.5);
    expect(contrast("#336699", "#336699")).toBe(1);
    expect(luminance("#FFFFFF")).toBe(1);
    expect(luminance("#000000")).toBe(0);
    expect(luminance("#808080")).toBeCloseTo(0.2158605, 6);
  });

  it("a translucent foreground is composited over the background before measuring", () => {
    expect(contrast("rgb(0 0 0 / 0.5)", "#fff")).toBeCloseTo(contrast({ r: 127.5, g: 127.5, b: 127.5 }, "#fff"), 10);
    expect(contrast({ r: 0, g: 0, b: 0, a: 0.5 }, "#fff")).toBeCloseTo(contrast("rgb(0 0 0 / 0.5)", "#fff"), 10);
    expect(contrast("#00000000", "#fff")).toBe(1);
  });

  it("[INV-design-color-science-15] an unreadable colour gives NaN contrast, which fails every minimum and grades fail", () => {
    for (const bad of ["", "#12", "url(x)", "rgb(1,2)"]) {
      const r = contrast(bad, "#fff");
      expect(Number.isNaN(r)).toBe(true);
      expect(r >= 1).toBe(false);
      expect(grade(r)).toBe("fail");
      expect(ratioLabel(r)).toBe("n/a");
      expect(Number.isNaN(contrast("#000", bad))).toBe(true);
      expect(Number.isNaN(luminance(bad))).toBe(true);
    }
  });
});

describe("ratioLabel and grade", () => {
  it("[INV-design-color-science-1] ratioLabel floors to one decimal: 4.499 reads 4.4 and no label ever reads above its ratio", () => {
    expect(ratioLabel(4.499)).toBe("4.4");
    expect(ratioLabel(4.4999999999999)).toBe("4.4");
    expect(ratioLabel(4.5)).toBe("4.5");
    expect(ratioLabel(2.98)).toBe("2.9");
    expect(ratioLabel(6.99)).toBe("6.9");
    expect(ratioLabel(2.3)).toBe("2.3"); // 2.3 * 10 is 22.999... in floating point
    expect(ratioLabel(21)).toBe("21.0");
    expect(ratioLabel(contrast("#777", "#fff"))).toBe("4.4");
    const rng = mulberry32(17);
    for (let i = 0; i < 20000; i++) {
      const r = 1 + rng() * 20;
      const shown = Number(ratioLabel(r));
      expect(shown).toBeLessThanOrEqual(r);
      expect(r - shown).toBeLessThan(0.1);
      for (const min of [3, 4.5, 7]) if (r < min) expect(shown).toBeLessThan(min);
    }
  });

  it("grades the raw ratio for body and large text", () => {
    expect(grade(7)).toBe("AAA");
    expect(grade(6.999)).toBe("AA");
    expect(grade(4.499)).toBe("AA-large");
    expect(grade(4.5)).toBe("AA");
    expect(grade(2.99)).toBe("fail");
    expect(grade(4.5, { large: true })).toBe("AAA");
    expect(grade(3, { large: true })).toBe("AA");
    expect(grade(2.999, { large: true })).toBe("fail");
  });
});

describe("bestInk, blendOver, mixHex", () => {
  it("null or junk options and candidate lists never throw", () => {
    for (const o of [null, 7, "x"]) expect(grade(5, o as never)).toBe("AA");
    expect(bestInk("#FFFFFF", null as never)).toBeNull();
    expect(bestInk("#FFFFFF", "#000" as never)).toBeNull();
  });

  it("bestInk measures rather than cutting at a luminance, ties go to the first candidate", () => {
    expect(bestInk("#FFFF00")).toBe("#000000");
    expect(bestInk("#1B2A55")).toBe("#FFFFFF");
    expect(bestInk("#777777", ["#111111", "#FAFAFA"])).toBe("#FAFAFA");
    expect(bestInk("#808080", ["#000", "#000"])).toBe("#000000");
    expect(bestInk("#808080", ["nope", "#fff"])).toBe("#FFFFFF");
    expect(bestInk("nope")).toBeNull();
    expect(bestInk("#fff", [])).toBeNull();
  });

  it("blendOver paints a tint over an opaque page, using the colour's own alpha unless one is given", () => {
    expect(blendOver("#E8441A", "#FFFFFF", 0.1)).toBe("#FDECE8");
    expect(blendOver("#E8441A", "#FFFFFF", 1)).toBe("#E8441A");
    expect(blendOver("#E8441A", "#FFFFFF", 0)).toBe("#FFFFFF");
    expect(blendOver("rgb(0 0 0 / 50%)", "#FFFFFF")).toBe("#808080");
    expect(blendOver("#000", "#fff", 7)).toBe("#000000");
    expect(blendOver("#000", "nope", 0.5)).toBeNull();
    expect(blendOver("#000", "#fff", NaN)).toBeNull();
  });

  it("mixHex interpolates in OKLab and clamps t", () => {
    expect(mixHex("#000", "#fff", 0)).toBe("#000000");
    expect(mixHex("#000", "#fff", 1)).toBe("#FFFFFF");
    expect(mixHex("#000", "#fff", 5)).toBe("#FFFFFF");
    const mid = mixHex("#000000", "#FFFFFF", 0.5)!;
    expect(mid).toBe("#636363"); // OKLab L 0.5, not the sRGB midpoint #808080
    expect(mixHex("#000", "x", 0.5)).toBeNull();
  });
});
