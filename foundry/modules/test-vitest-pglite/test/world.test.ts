import { describe, expect, it } from "vitest";
import { defineWorld } from "../src/index";

interface Services {
  readonly created: string[];
  createOrg(name: string): { id: number; name: string };
}

function services(): Services {
  const created: string[] = [];
  return {
    created,
    createOrg: (name) => {
      created.push(name);
      return { id: created.length, name };
    },
  };
}

const world = defineWorld<Services>()
  .with("org", (ctx) => ctx.deps.createOrg(`org-${ctx.rand.int(100, 999)}`))
  .with("member", (ctx) => ({ orgId: ctx.world.org.id, joined: ctx.now.toISOString(), score: ctx.rand.int(0, 100) }));

describe("test worlds", () => {
  it("builds factories in order through the services, each seeing the earlier ones, deterministically per seed", async () => {
    const deps = services();
    const w = await world.make({ deps, now: "2026-03-01T00:00:00Z", seed: "w1" });
    expect(w.member.orgId).toBe(w.org.id);
    expect(w.member.joined).toBe("2026-03-01T00:00:00.000Z");
    expect(deps.created).toEqual([w.org.name]);
    const again = await world.make({ deps: services(), now: 0, seed: "w1" });
    expect(again.org.name).toBe(w.org.name);
    expect(again.member.score).toBe(w.member.score);
    expect(world.names).toEqual(["org", "member"]);
  });

  it("an override replaces a factory with a value or a function, and leaves the other factories' streams alone", async () => {
    const base = await world.make({ deps: services(), now: 0, seed: "w2" });
    const deps = services();
    const w = await world.make({ deps, now: 0, seed: "w2", overrides: { org: { id: 42, name: "given" } } });
    expect(w.org).toEqual({ id: 42, name: "given" });
    expect(w.member.orgId).toBe(42);
    expect(w.member.score).toBe(base.member.score);
    expect(deps.created).toEqual([]);
    const viaFn = await world.make({ deps: services(), now: 0, overrides: { member: (ctx) => ({ orgId: -1, joined: ctx.now.toISOString(), score: 0 }) } });
    expect(viaFn.member.orgId).toBe(-1);
    await expect(world.make({ deps: services(), now: 0, overrides: { nope: 1 } as never })).rejects.toThrow(/names no factory/);
  });

  it("refuses a duplicate or empty factory name, and a factory cannot change what an earlier one built", async () => {
    expect(() => world.with("org" as never, () => 1)).toThrow(/unique/);
    expect(() => defineWorld<null>().with("", () => 1)).toThrow(/unique/);
    const sneaky = defineWorld<null>()
      .with("a", () => ({ n: 1 }))
      .with("b", (ctx) => {
        expect(() => {
          (ctx.world as Record<string, unknown>)["a"] = 2;
        }).toThrow(TypeError);
        return true;
      });
    const w = await sneaky.make({ deps: null, now: 0 });
    expect(w.a).toEqual({ n: 1 });
  });
});
