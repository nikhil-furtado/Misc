import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { extendTailwindMerge, twMerge } from "tailwind-merge";
import { ALIASES, TOKEN_ROLES, TYPE_STEPS } from "../../design-tokens-contract/src";
import { CONTRACT_SCALE, VOICE_CONFLICTS, cn, createCn, textSizesFromScale } from "../src/index";

const bridge = readFileSync(fileURLToPath(new URL("../../design-tokens-contract/css/tailwind-theme.css", import.meta.url)), "utf8");

describe("cn", () => {
  it("[INV-ui-scaffold-1] every custom text size survives every colour token in either order, and text-sm then a step keeps the last", () => {
    for (const s of CONTRACT_SCALE.textSizes) {
      for (const c of CONTRACT_SCALE.colors) {
        expect(cn(`text-${s} text-${c}`)).toBe(`text-${s} text-${c}`);
        expect(cn(`text-${c}`, `text-${s}`)).toBe(`text-${c} text-${s}`);
      }
      expect(cn(`text-sm text-${s}`)).toBe(`text-${s}`);
      expect(cn(`text-${s}`, "text-sm")).toBe("text-sm");
    }
    expect(cn("text-step-0 text-step-2")).toBe("text-step-2");
    expect(cn("text-ink-1", "text-ink-3")).toBe("text-ink-3");
  });

  it("[INV-ui-scaffold-2] cn() keeps a custom text-dense class when merged with text-sm and still dedupes p-2 p-4", () => {
    const local = createCn({ textSizes: ["dense"], colors: ["ink-1"] });
    expect(local("text-sm text-dense")).toBe("text-dense");
    expect(local("text-dense text-ink-1")).toBe("text-dense text-ink-1");
    expect(local("p-2 p-4")).toBe("p-4");
    expect(cn("p-2 p-4")).toBe("p-4");
    expect(cn("px-2 py-1 p-3")).toBe("p-3");
    // The hazard the registry exists for: plain tailwind-merge reads the unknown size as a colour and drops it.
    expect(twMerge("text-dense text-ink-1")).toBe("text-ink-1");
    expect(twMerge("text-step-n2 text-critical")).toBe("text-critical");
  });

  it("[INV-ui-scaffold-3] the merge registry is generated from the token contract: every type step, role and alias the bridge declares", () => {
    const bridgeSizes = [...bridge.matchAll(/--text-([a-z0-9-]+):/g)].map((m) => m[1]);
    // Integer-like keys ("0".."5") come first in object order, so compare as sets.
    expect([...textSizesFromScale(TYPE_STEPS)].sort()).toEqual([...bridgeSizes].sort());
    expect([...CONTRACT_SCALE.textSizes].sort()).toEqual([...bridgeSizes].sort());
    expect(bridgeSizes.length).toBe(Object.keys(TYPE_STEPS).length);
    const bridgeColors = [...bridge.matchAll(/--color-([a-z0-9-]+):/g)].map((m) => m[1]);
    expect([...CONTRACT_SCALE.colors].sort()).toEqual([...bridgeColors].sort());
    expect(CONTRACT_SCALE.colors).toEqual(expect.arrayContaining([...TOKEN_ROLES, ...Object.keys(ALIASES)]));
  });

  it("dedupes the contract's spacing, radius, shadow and font names", () => {
    expect(cn("p-s p-m")).toBe("p-m");
    expect(cn("gap-s gap-2")).toBe("gap-2");
    expect(cn("rounded-card rounded-control")).toBe("rounded-control");
    expect(cn("shadow-1 shadow-overlay")).toBe("shadow-overlay");
    expect(cn("font-ui font-mono")).toBe("font-mono");
    expect(cn("font-ui font-bold")).toBe("font-ui font-bold");
    expect(cn("bg-surface-1 bg-signal-wash")).toBe("bg-signal-wash");
    expect(cn("border-line-1 border-2")).toBe("border-line-1 border-2");
  });

  it("[INV-ui-scaffold-20] createCn refuses a name that is both a size and a colour, and a name that is not a class suffix", () => {
    expect(() => createCn({ textSizes: ["body"], colors: ["body"] })).toThrow(/both a text size and a colour/);
    expect(() => createCn({ textSizes: ["Body Text"] })).toThrow(TypeError);
    expect(() => createCn({ colors: [""] })).toThrow(TypeError);
  });

  it("[INV-ui-scaffold-20] createCn refuses a colour named like another utility, which registering it would take over", () => {
    // What the refusal prevents: a registered colour "lg" makes text-lg a colour, so the size is dropped beside a colour.
    expect(extendTailwindMerge({ extend: { theme: { color: ["lg"] } } })("text-lg text-ink")).toBe("text-ink");
    for (const name of ["lg", "2xl", "base", "2", "none", "cover", "inset", "dashed"]) {
      expect(() => createCn({ colors: ["ink", name] }), name).toThrow(/already means another utility/);
    }
    expect(() => createCn({ colors: ["lg"] })).toThrow(/text-lg/);
    expect(() => createCn({ shadows: ["overlay"], colors: ["overlay"] })).toThrow(/shadow-overlay/);
    // Every contract colour is accepted, and reads as a colour under every colour prefix.
    for (const p of ["text", "bg", "border", "ring", "outline", "fill", "stroke", "decoration", "shadow", "divide"]) {
      for (const c of CONTRACT_SCALE.colors) expect(cn(`${p}-${c} ${p}-ink-1`)).toBe(`${p}-ink-1`);
    }
  });

  it("voices replace the size, family and weight before them; extra groups and conflicts are honoured", () => {
    const local = createCn({ ...CONTRACT_SCALE, voices: ["lbl", "lbl-field"], extraGroups: { "h-density": ["h-row", "h-ctl"] }, conflicts: { "h-density": ["h"] } });
    expect(local("text-step-1 font-bold tracking-wide lbl")).toBe("lbl");
    expect(local("lbl text-ink-2")).toBe("lbl text-ink-2");
    expect(local("lbl lbl-field")).toBe("lbl-field");
    expect(local("h-row h-ctl")).toBe("h-ctl");
    expect(local("h-4 h-row")).toBe("h-row");
    expect(VOICE_CONFLICTS).toContain("font-size");
  });

  it("textSizesFromScale names minus steps with n and takes a list or a prefix", () => {
    expect(textSizesFromScale({ "-1": 1, lead: 1, "0": 1 })).toEqual(["step-0", "step-n1", "step-lead"]);
    expect(textSizesFromScale(["-2", "0"])).toEqual(["step-n2", "step-0"]);
    expect(textSizesFromScale(["dense", "meta"], "")).toEqual(["dense", "meta"]);
  });

  it("joins conditional inputs the way clsx does", () => {
    expect(cn("a", false, null, undefined, { b: true, c: false }, ["d", ["e"]])).toBe("a b d e");
  });
});
