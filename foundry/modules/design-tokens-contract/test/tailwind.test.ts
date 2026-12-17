// The Tailwind v4 leg. Tailwind is a peer dependency of an app, not of this module: the test compiles with the
// pinned compiler when one is installed (the app's node_modules, or FOUNDRY_TAILWIND_DIR) and is skipped otherwise.
import { describe, expect, it } from "vitest";
import { FOUNDRY_PLAIN, OVERLAY_STYLES } from "../src/index";
import { Cascade, type El } from "./helpers/cascade";
import { modulePath } from "./helpers/files";
import { buildTailwind, tailwindVersion } from "./helpers/tailwind";

const version = tailwindVersion();
const ENTRY = '@import "tailwindcss";\n@import "./tokens.css";\n@import "./tailwind-theme.css";\n';
const OVERLAY_CLASSES = [...new Set(Object.values(OVERLAY_STYLES).flatMap((s) => s.split(/\s+/)))];
const CANDIDATES = ["bg-canvas", "text-ink-1", "border-line-1", "dark:bg-surface-2", "bg-primary", "text-muted-foreground", ...OVERLAY_CLASSES];
const light = (role: string): string => FOUNDRY_PLAIN.color[role as "canvas"]!.light!;
const dark = (role: string): string => FOUNDRY_PLAIN.color[role as "canvas"]!.dark!;
const esc = (cls: string): string => cls.replace(/[:/[\]]/g, (c) => `\\${c}`);

describe.skipIf(version === null)(`Tailwind v4 fixture (${version ?? "not installed"})`, () => {
  let built: Promise<string> | undefined;
  const css = (): Promise<string> => (built ??= buildTailwind(ENTRY, modulePath("css"), CANDIDATES));
  const target: El = { tag: "div", classes: ["bg-canvas", "text-ink-1", "border-line-1", "dark:bg-surface-2"] };

  it("[INV-design-tokens-contract-1] utilities read the raw role variable, so one scope flips them all", async () => {
    const out = await css();
    expect(out).toMatch(/\.bg-canvas\s*\{\s*background-color:\s*var\(--canvas\);/);
    expect(out).toMatch(/\.text-ink-1\s*\{\s*color:\s*var\(--ink-1\);/);
    expect(out).toMatch(/\.border-line-1\s*\{\s*border-color:\s*var\(--line-1\);/);
    expect(out).toMatch(/\.bg-primary\s*\{\s*background-color:\s*var\(--primary\);/);
    for (const cls of OVERLAY_CLASSES) expect(out, cls).toContain(`.${esc(cls)}`);
  });

  it("[INV-design-tokens-contract-4] the compiled sheet never declares a variable as itself", async () => {
    const out = await css();
    const self = [...out.matchAll(/(--[a-z0-9-]+)\s*:\s*var\(\1\)\s*[;}]/g)].map((m) => m[1]);
    expect(self).toEqual([]);
  });

  it("[INV-design-tokens-contract-2] a .theme-light island inside .dark computes the light scope's colours through Tailwind utilities", async () => {
    const c = new Cascade(await css());
    const inIsland: El[] = [{ tag: "html", classes: ["dark"] }, { tag: "div", classes: ["theme-light"] }, target];
    expect(c.computed(inIsland, "background-color")).toBe(light("canvas"));
    expect(c.computed(inIsland, "color")).toBe(light("ink-1"));
    expect(c.computed(inIsland, "border-color")).toBe(light("line-1"));
    const outside: El[] = [{ tag: "html", classes: ["dark"] }, target];
    expect(c.computed(outside, "background-color")).toBe(dark("surface-2"));
    expect(c.computed(outside, "color")).toBe(dark("ink-1"));
    expect(c.computed(outside, "border-color")).toBe(dark("line-1"));
    const plain: El[] = [{ tag: "html" }, target];
    expect(c.computed(plain, "background-color")).toBe(light("canvas"));
  });

  it("[INV-design-tokens-contract-12] dark: utilities compute through the nearest mode scope, also under a light root", async () => {
    const c = new Cascade(await css());
    const lightAttr = { "data-mode": "light" };
    const darkAttr = { "data-mode": "dark" };
    const surface2 = dark("surface-2");
    const cases: [string, El[], string][] = [
      ["dark root class", [{ tag: "html", classes: ["dark"] }, target], surface2],
      ["dark root attribute", [{ tag: "html", attrs: darkAttr }, target], surface2],
      ["light root attribute, dark section", [{ tag: "html", attrs: lightAttr }, { tag: "div", classes: ["dark"] }, target], surface2],
      ["light root class, dark section", [{ tag: "html", classes: ["theme-light"] }, { tag: "div", classes: ["dark"] }, target], surface2],
      ["light island in dark", [{ tag: "html", classes: ["dark"] }, { tag: "div", classes: ["theme-light"] }, target], light("canvas")],
      ["light attribute island in dark", [{ tag: "html", attrs: darkAttr }, { tag: "div", attrs: lightAttr }, target], light("canvas")],
      ["dark in light in dark", [{ tag: "html", classes: ["dark"] }, { tag: "div", classes: ["theme-light"] }, { tag: "div", classes: ["dark"] }, target], surface2],
      ["no mode", [{ tag: "html" }, target], light("canvas")],
    ];
    for (const [name, path, want] of cases) {
      expect(c.computed(path, "background-color"), name).toBe(want);
      expect(c.computed(path, "color"), name).toBe(want === light("canvas") ? light("ink-1") : dark("ink-1"));
    }
  });

  it("an overlay recipe computes its surface, ink and elevation in each mode", async () => {
    const c = new Cascade(await css());
    const popover: El = { tag: "div", classes: OVERLAY_STYLES.popover.split(" ") };
    const modes: [string, El, (role: string) => string][] = [["light", { tag: "html" }, light], ["dark", { tag: "html", classes: ["dark"] }, dark]];
    for (const [mode, root, pick] of modes) {
      const path: El[] = [root, popover];
      expect(c.computed(path, "background-color"), mode).toBe(pick("surface-1"));
      expect(c.computed(path, "color"), mode).toBe(pick("ink-1"));
      expect(c.computed(path, "border-radius"), mode).toBe("10px");
      expect(c.customs(path).get("--tw-shadow"), mode).toContain(`color-mix(in srgb, ${pick(mode === "light" ? "ink-1" : "surface-sunken")} `);
    }
  });
});
