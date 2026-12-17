import postcss, { type AtRule } from "postcss";
import { describe, expect, it } from "vitest";
import { FOUNDRY_PLAIN, GLASS } from "../src/index";
import { Cascade, evalSupports, matches, specificity, type El } from "./helpers/cascade";
import { moduleText } from "./helpers/files";

const sheet = `${moduleText("css/tokens.css")}\n${moduleText("css/surfaces.css")}`;
const html = (classes: string[] = [], attrs: Record<string, string> = {}): El => ({ tag: "html", classes, attrs });
const div = (classes: string[] = [], attrs: Record<string, string> = {}): El => ({ tag: "div", classes, attrs });
const light = (role: string): string => FOUNDRY_PLAIN.color[role as "canvas"]!.light!;
const dark = (role: string): string => FOUNDRY_PLAIN.color[role as "canvas"]!.dark!;

describe("the test cascade itself", () => {
  it("orders layers, specificity and source like a browser and evaluates feature queries", () => {
    const c = new Cascade("@layer a, b; @layer b { .x { --v: b; } } @layer a { .x.y { --v: a; } } .x { --w: un; } :root .x { --w: rooted; }");
    const path = [html(), div(["x", "y"])];
    expect(c.customs(path).get("--v")).toBe("b");
    expect(c.customs(path).get("--w")).toBe("rooted");
    expect(specificity(":where(.a, .b) .c")).toEqual([0, 1, 0]);
    expect(specificity(".a:not(.b)")).toEqual([0, 2, 0]);
    expect(matches(".a > .b", [div(["a"]), div(["b"])])).toBe(true);
    expect(matches(".a > .b", [div(["a"]), div(), div(["b"])])).toBe(false);
    expect(matches(".a .b", [div(["a"]), div(), div(["b"])])).toBe(true);
    expect(() => matches(".a + .b", [div(["a"]), div(["b"])])).toThrow("cannot decide");
    const yes = () => true;
    const noBlur = (p: string) => !p.includes("backdrop-filter");
    expect(evalSupports("(a: b) and ((backdrop-filter: blur(1px)) or (-webkit-backdrop-filter: blur(1px)))", yes)).toBe(true);
    expect(evalSupports("(a: b) and ((backdrop-filter: blur(1px)) or (-webkit-backdrop-filter: blur(1px)))", noBlur)).toBe(false);
    expect(evalSupports("not (backdrop-filter: blur(1px))", noBlur)).toBe(true);
    const cyc = new Cascade(":root { --a: var(--b); --b: var(--a); --c: var(--missing, 1px); }");
    expect(cyc.customs([html()]).has("--a")).toBe(false);
    expect(cyc.customs([html()]).get("--c")).toBe("1px");
  });

  it("refuses what it cannot model instead of guessing, also inside :not()", () => {
    const el = [div(["a"], { id: "x", "data-x": "y z" })];
    expect(() => matches(".a:not(.b + .c)", el)).toThrow("cannot decide");
    expect(() => matches(".a:not(:nth-child(2))", el)).toThrow("cannot decide");
    expect(() => matches(".a:not([data-x=y i])", el)).toThrow("cannot decide");
    expect(matches(".a:not(#x)", el)).toBe(false);
    expect(matches(".a:not([data-x~=y])", el)).toBe(false);
    expect(matches(".a:not(:hover)", el)).toBe(true); // an element at rest
    expect(matches(".a::before", el)).toBe(false);
    expect(matches(".b:not(.b + .c)", el)).toBe(false); // decided by .b alone
    expect(() => new Cascade(".a { color: red !important; }").declarations(el, 0)).toThrow("!important");
    expect(new Cascade(".b { color: red !important; }").declarations(el, 0)).toEqual([]);
    expect(() => new Cascade("@layer a { @layer b { .a { --v: 1; } } }")).toThrow("nested @layer");
    expect(() => new Cascade("@layer a.b { .a { --v: 1; } }")).toThrow("nested @layer");
    expect(() => new Cascade("@scope (.a) { .b { --v: 1; } }")).toThrow("@scope");
  });
});

describe("mode scopes on tokens.css", () => {
  const c = new Cascade(sheet);

  it("[INV-design-tokens-contract-2] a .theme-light island inside .dark resolves roles, aliases and shadows to light", () => {
    const island = [html(["dark"]), div(["theme-light"]), div()];
    const v = c.customs(island);
    expect(v.get("--canvas")).toBe(light("canvas"));
    expect(v.get("--background")).toBe(light("canvas"));
    expect(v.get("--primary")).toBe(light("signal"));
    expect(v.get("--muted-foreground")).toBe(light("ink-3"));
    expect(v.get("--shadow-2")).toContain(`color-mix(in srgb, ${light("ink-1")} 14%, transparent)`);
    const outside = c.customs([html(["dark"]), div()]);
    expect(outside.get("--background")).toBe(dark("canvas"));
    expect(outside.get("--shadow-2")).toContain(`color-mix(in srgb, ${dark("surface-sunken")} 70%, transparent)`);
  });

  it("[INV-design-tokens-contract-2] the same holds for data-mode attributes, both ways round", () => {
    expect(c.customs([html([], { "data-mode": "dark" }), div([], { "data-mode": "light" })]).get("--card")).toBe(light("surface-1"));
    expect(c.customs([html(), div([], { "data-mode": "dark" })]).get("--card")).toBe(dark("surface-1"));
    expect(c.customs([html(), div(["dark"]), div(["theme-light"]), div(["dark"])]).get("--ring")).toBe(dark("ring"));
    expect(c.computed([html(["dark"]), div(["theme-light"])], "color-scheme")).toBe("light");
  });

  it("[INV-design-tokens-contract-5] a mode island keeps the density and reduced motion of the region around it", () => {
    const region = [html(), div([], { "data-density": "comfortable" }), div(["dark"])];
    expect(c.customs(region).get("--row-h")).toBe("40px");
    expect(c.customs([html(["dark"]), div([], { "data-density": "compact" }), div(["theme-light"])]).get("--ctl-h")).toBe("28px");
    const reduced = new Cascade(sheet, { media: ["prefers-reduced-motion: reduce"] });
    expect(reduced.customs([html(), div(["dark"])]).get("--duration-base")).toBe("0ms");
    expect(c.customs([html(), div(["dark"])]).get("--duration-base")).toBe("200ms");
  });

  it("[INV-design-tokens-contract-12] the dark variant follows the nearest mode scope: a light root never blocks a dark section", () => {
    const variant = postcss.parse(moduleText("css/tailwind-theme.css")).nodes.find((n): n is AtRule => n.type === "atrule" && n.name === "custom-variant")!;
    const selector = /^dark \((.*)\)$/.exec(variant.params)![1]!.replace("&", ".probe");
    const probe = div(["probe"]);
    const lightAttr = { "data-mode": "light" };
    const darkAttr = { "data-mode": "dark" };
    const cases: [string, El[], boolean][] = [
      ["dark root class", [html(["dark"]), probe], true],
      ["dark root attribute", [html([], darkAttr), probe], true],
      ["dark element itself", [html(), div(["dark", "probe"])], true],
      ["no mode", [html(), probe], false],
      ["light root", [html(["theme-light"]), probe], false],
      ["dark section under a light root attribute", [html([], lightAttr), div(["dark"]), probe], true],
      ["dark section under a light root class", [html(["theme-light"]), div(["dark"]), probe], true],
      ["dark attribute section under a light root", [html([], lightAttr), div([], darkAttr), probe], true],
      ["light island in dark (class)", [html(["dark"]), div(["theme-light"]), probe], false],
      ["light island in dark (attribute)", [html(["dark"]), div([], lightAttr), probe], false],
      ["light island element itself", [html([], darkAttr), div(["theme-light", "probe"])], false],
      ["dark in light in dark", [html(["dark"]), div(["theme-light"]), div(["dark"]), probe], true],
      ["dark in light in dark under a light root", [html([], lightAttr), div(["dark"]), div(["theme-light"]), div([], darkAttr), probe], true],
      ["light in dark under a light root", [html([], lightAttr), div(["dark"]), div(["theme-light"]), probe], false],
    ];
    for (const [name, path, want] of cases) expect(matches(selector, path), name).toBe(want);
  });
});

describe("glass fallbacks on surfaces.css", () => {
  const glass = (env: ConstructorParameters<typeof Cascade>[1], path: El[]) => new Cascade(sheet, env).computed(path, "background-color");
  const translucent = (hex: string) => `rgba(${parseInt(hex.slice(1, 3), 16)}, ${parseInt(hex.slice(3, 5), 16)}, ${parseInt(hex.slice(5, 7), 16)}, ${GLASS.opacity})`;

  it("[INV-design-tokens-contract-8] .glass is an opaque surface without backdrop-filter, under reduced transparency and in the solid preset", () => {
    const supported = { supports: () => true };
    expect(glass(supported, [html(), div(["glass"])])).toBe(translucent(light("surface-1")));
    expect(glass(supported, [html(["dark"]), div(["glass"])])).toBe(translucent(dark("surface-1")));
    expect(glass({ supports: (p) => !p.includes("backdrop-filter") }, [html(), div(["glass"])])).toBe(light("surface-1"));
    expect(glass({ supports: (p) => !p.includes("background-color") }, [html(["dark"]), div(["glass"])])).toBe(dark("surface-1"));
    expect(glass({ ...supported, media: ["prefers-reduced-transparency: reduce"] }, [html(), div(["glass"])])).toBe(light("surface-1"));
    expect(glass(supported, [html([], { "data-glass": "solid" }), div(["glass"])])).toBe(light("surface-1"));
    expect(glass(supported, [html(), div(["glass", "glass-solid"])])).toBe(light("surface-1"));
  });

  it("surfaces keep one edge: .surface has a border and no shadow, .surface-raised a shadow and no border", () => {
    const c = new Cascade(sheet);
    expect(c.computed([html(), div(["surface"])], "box-shadow")).toBe("none");
    expect(c.computed([html(), div(["surface-raised"])], "border")).toBe("0");
    expect(c.computed([html(["dark"]), div(["atmosphere"])], "background-image")).toContain(dark("signal-wash"));
  });
});
