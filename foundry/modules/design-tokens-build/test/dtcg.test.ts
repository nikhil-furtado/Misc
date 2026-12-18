// DTCG in and out: the round trip, aliases per mode, and the typed errors for cycles, depth and missing targets.
import { describe, expect, it } from "vitest";
import { TOKEN_ROLES } from "../../design-tokens-contract/src/index";
import { TokenBuildError, emitCss, readDtcg, toDtcg, type ResolvedTheme } from "../src/index";
import { fixtureTheme, plainTheme } from "./helpers/fixture";

type Doc = Record<string, unknown> & { color: Record<string, unknown> };
const docOf = (t: ResolvedTheme): Doc => JSON.parse(JSON.stringify(toDtcg(t))) as Doc;

/** A DTCG doc whose canvas reaches its colour through `hops` alias hops (canvas -> p(n) -> ... -> p0). */
function chainDoc(hops: number): Doc {
  const n = hops - 1;
  const doc = docOf(plainTheme());
  const palette: Record<string, unknown> = { $type: "color", p0: { $value: "#fafafa" } };
  for (let i = 1; i <= n; i++) palette[`p${i}`] = { $value: `{palette.p${i - 1}}` };
  doc["palette"] = palette;
  doc.color["canvas"] = { $value: `{palette.p${n}}`, $extensions: { mode: { dark: "#121211" } } };
  return doc;
}

const codeOf = (fn: () => unknown): string => {
  try {
    fn();
  } catch (e) {
    return e instanceof TokenBuildError ? e.code : `other:${String(e)}`;
  }
  return "no error";
};

describe("toDtcg / readDtcg", () => {
  it("[INV-design-tokens-build-7] round-trips the fixture theme: same modes, values as authored, extension and pairs", () => {
    const t = fixtureTheme();
    const back = readDtcg(JSON.stringify(toDtcg(t)));
    expect(back.id).toBe(t.id);
    expect(back.modes).toEqual(t.modes);
    expect(back.color).toEqual(t.color);
    expect(back.extensions).toEqual(t.extensions);
    expect(back.extensionPairs).toEqual(t.extensionPairs);
    expect(back.fonts).toEqual(t.fonts);
    expect(emitCss(back)).toBe(emitCss(t));
  });
  it("writes oklch as an oklch colour object and every other colour as sRGB components with a hex twin", () => {
    const doc = docOf(fixtureTheme());
    const wash = doc.color["signal-wash"] as { $extensions: { mode: { dark: { colorSpace: string; components: number[] } } } };
    expect(wash.$extensions.mode.dark.colorSpace).toBe("oklch");
    expect(wash.$extensions.mode.dark.components).toEqual([0.3, 0.06, 270]);
    const canvas = doc.color["canvas"] as { $value: { colorSpace: string; hex: string } };
    expect(canvas.$value).toMatchObject({ colorSpace: "srgb", hex: "#f7f7f6" });
    const scrim = doc.color["scrim"] as { $value: { alpha?: number } };
    expect(scrim.$value.alpha).toBeGreaterThan(0.4);
    expect(scrim.$value.alpha).toBeLessThan(0.5);
  });
  it("reads plain string values, group $type inheritance and a document without foundry metadata", () => {
    const doc = docOf(plainTheme());
    delete doc["$extensions"];
    for (const role of TOKEN_ROLES) {
      const n = doc.color[role] as { $value: unknown; $extensions?: unknown };
      doc.color[role] = { $value: (n.$value as { hex?: string }).hex ?? "#808080" };
    }
    const t = readDtcg(doc, { id: "plain-strings" });
    expect(t.id).toBe("plain-strings");
    expect(Object.keys(t.modes)).toEqual(["light"]);
    expect(t.color.canvas.light).toBe("#f7f7f6");
  });
  it("resolves aliases per mode, the dark override included", () => {
    const doc = chainDoc(2);
    doc.color["ink-1"] = { $value: "{palette.p1}", $extensions: { mode: { dark: "{palette.dk}" } } };
    (doc["palette"] as Record<string, unknown>)["dk"] = { $value: "#eeeeec" };
    const t = readDtcg(doc);
    expect(t.color.canvas).toEqual({ light: "#fafafa", dark: "#121211" });
    expect(t.color["ink-1"]).toEqual({ light: "#fafafa", dark: "#eeeeec" });
  });
});

describe("[INV-design-tokens-build-6] alias failures are typed errors, never a hang or a silent value", () => {
  it(`a chain of 8 hops resolves and 9 hops is alias-depth`, () => {
    expect(readDtcg(chainDoc(8)).color.canvas.light).toBe("#fafafa");
    expect(codeOf(() => readDtcg(chainDoc(9)))).toBe("alias-depth");
    expect(codeOf(() => readDtcg(chainDoc(200)))).toBe("alias-depth");
  });
  it("a cycle is alias-cycle, a missing target alias-missing, a non-colour target bad-value", () => {
    const cyc = chainDoc(2);
    (cyc["palette"] as Record<string, unknown>)["p0"] = { $value: "{palette.p1}" };
    expect(codeOf(() => readDtcg(cyc))).toBe("alias-cycle");
    const self = docOf(plainTheme());
    self.color["canvas"] = { $value: "{color.canvas}" };
    expect(codeOf(() => readDtcg(self))).toBe("alias-cycle");
    const miss = docOf(plainTheme());
    miss.color["canvas"] = { $value: "{palette.nowhere}" };
    expect(codeOf(() => readDtcg(miss))).toBe("alias-missing");
    const dim = docOf(plainTheme());
    dim["space"] = { $type: "dimension", s1: { $value: "4px" } };
    dim.color["canvas"] = { $value: "{space.s1}" };
    expect(codeOf(() => readDtcg(dim))).toBe("bad-value");
    // a colour-looking value under a non-colour $type is still refused, by its type
    const typed = docOf(plainTheme());
    typed["space"] = { $type: "dimension", s1: { $value: "#123456" } };
    typed.color["canvas"] = { $value: "{space.s1}", $extensions: { mode: { dark: "#121211" } } };
    expect(codeOf(() => readDtcg(typed))).toBe("bad-value");
    expect(() => readDtcg(typed)).toThrow(/dimension/);
  });
  it("a value that is not a colour, a missing role, a bad id or two default modes is refused", () => {
    const bad = docOf(plainTheme());
    bad.color["canvas"] = { $value: "url(javascript:alert(1))" };
    expect(codeOf(() => readDtcg(bad))).toBe("bad-value");
    const missing = docOf(plainTheme());
    delete missing.color["ink-3"];
    expect(codeOf(() => readDtcg(missing))).toBe("bad-document");
    const id = docOf(plainTheme());
    ((id["$extensions"] as { foundry: { id: string } }).foundry).id = "Bad Id";
    expect(codeOf(() => readDtcg(id))).toBe("bad-document");
    const two = docOf(plainTheme());
    ((two["$extensions"] as { foundry: { modes: Record<string, unknown> } }).foundry).modes = { light: { default: true }, dark: { default: true } };
    expect(codeOf(() => readDtcg(two))).toBe("bad-document");
    expect(codeOf(() => readDtcg("[1]"))).toBe("bad-document");
  });
});

describe("[INV-design-tokens-build-5] an extension may not take a reserved name", () => {
  it("color.secondary (a library alias) and color.radius are refused as extensions; a free name is read", () => {
    for (const name of ["secondary", "primary-foreground", "radius", "shadow-1", "chart-3", "tw-ring-color"]) {
      const doc = docOf(plainTheme());
      doc.color[name] = { $value: "#336699", $extensions: { mode: { dark: "#99bbdd" } } };
      expect(codeOf(() => readDtcg(doc)), name).toBe("reserved-name");
    }
    const ok = docOf(plainTheme());
    ok.color["spot"] = { $value: "#336699", $extensions: { mode: { dark: "#99bbdd" }, foundry: { pairs: [{ bg: "canvas", min: 3, purpose: "spot mark" }] } } };
    const t = readDtcg(ok);
    expect(t.extensions["spot"]).toEqual({ light: "#336699", dark: "#99bbdd" });
    expect(t.extensionPairs).toEqual([{ fg: "spot", bg: "canvas", min: 3, purpose: "spot mark" }]);
  });
  it("an extension name that is not a lower-case slug is bad-name", () => {
    const doc = docOf(plainTheme());
    doc.color["Spot Colour"] = { $value: "#336699", $extensions: { mode: { dark: "#99bbdd" } } };
    expect(codeOf(() => readDtcg(doc))).toBe("bad-name");
  });
});
