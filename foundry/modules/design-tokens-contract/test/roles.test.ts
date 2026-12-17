import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { describe, expect, it } from "vitest";
import { ALIASES, CONTRACT_VERSION, MODES, PAIRS, ROLE_GROUPS, STATE_TONES, TOKEN_ROLES, contractManifest, isTokenRole, scaleVar, tokenVar } from "../src/index";
import { scaleVars } from "../src/scales";
import { hasSchema, moduleText, modulePath, schemaPath } from "./helpers/files";

describe("roles", () => {
  it("has 60 unique roles in group order, every state tone with text, mark, wash and line", () => {
    expect(TOKEN_ROLES).toHaveLength(60);
    expect(new Set(TOKEN_ROLES).size).toBe(60);
    expect(TOKEN_ROLES).toEqual(Object.values(ROLE_GROUPS).flat());
    for (const t of STATE_TONES) for (const s of ["", "-mark", "-wash", "-line"]) expect(TOKEN_ROLES).toContain(`${t}${s}`);
    expect(MODES).toEqual(["light", "dark"]);
    expect(CONTRACT_VERSION).toBe(1);
  });

  it.skipIf(!hasSchema)("[INV-design-tokens-contract-20] TOKEN_ROLES is exactly the theme schema's role list and required colour set", () => {
    const schema = JSON.parse(readFileSync(schemaPath, "utf8")) as { $defs: { role: { enum: string[] } }; properties: { color: { required: string[] } } };
    expect([...TOKEN_ROLES]).toEqual(schema.$defs.role.enum);
    expect([...TOKEN_ROLES].sort()).toEqual([...schema.properties.color.required].sort());
  });

  it("tokenVar writes var(--role) and refuses a name that is not a role", () => {
    expect(tokenVar("ink-1")).toBe("var(--ink-1)");
    expect(tokenVar("signal-ink", "ink-1")).toBe("var(--signal-ink, var(--ink-1))");
    expect(() => tokenVar("ink-5" as never)).toThrow(TypeError);
    expect(() => tokenVar("ink-1", "nope" as never)).toThrow(TypeError);
    expect(isTokenRole("viz-8")).toBe(true);
    expect(isTokenRole("viz-9")).toBe(false);
    expect(isTokenRole(42)).toBe(false);
  });

  it("scaleVar names the custom property of a scale key and refuses unknown keys", () => {
    expect(scaleVar("space", "m")).toBe("--space-m");
    expect(scaleVar("type", "-2")).toBe("--step--2");
    expect(scaleVar("motion", "ease-standard")).toBe("--ease-standard");
    expect(scaleVar("density", "row-h")).toBe("--row-h");
    expect(() => scaleVar("radius", "xxl")).toThrow(TypeError);
    expect(scaleVars()).toContain("--z-modal");
  });
});

describe("machine-readable contract", () => {
  it("[INV-design-tokens-contract-19] contract/tokens.manifest.json is byte-equal to contractManifest()", () => {
    expect(moduleText("contract/tokens.manifest.json")).toBe(`${JSON.stringify(contractManifest(), null, 2)}\n`);
  });

  it("alias names are a reserved namespace: no contract role is named like a library alias", () => {
    const aliasNames = Object.keys(ALIASES);
    expect(aliasNames.length).toBeGreaterThan(0);
    expect(TOKEN_ROLES.filter((r) => aliasNames.includes(r))).toEqual([]);
    for (const target of Object.values(ALIASES)) expect(isTokenRole(target), target).toBe(true);
    expect(Object.keys(contractManifest().aliases)).toEqual(aliasNames);
  });

  it("the docs state the pairs count the code has", () => {
    for (const file of ["AGENT.md", "CHANGELOG.md"]) {
      const said = [...moduleText(file).matchAll(/`PAIRS` \((\d+) rows/g)].map((m) => Number(m[1]));
      expect(said.length, file).toBeGreaterThan(0);
      for (const n of said) expect(n, file).toBe(PAIRS.length);
    }
  });

  it("loads as plain JSON for non-TypeScript readers", () => {
    const url = pathToFileURL(modulePath("contract/tokens.manifest.json")).href;
    const data = JSON.parse(readFileSync(new URL(url), "utf8")) as { roles: string[]; pairs: unknown[] };
    expect(data.roles).toHaveLength(60);
    expect(data.pairs.length).toBeGreaterThanOrEqual(40);
  });
});
