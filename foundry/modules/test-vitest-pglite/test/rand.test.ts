import { describe, expect, it } from "vitest";
import { makeRand, round } from "../src/index";

const draw = (seed: string, ...parts: (string | number)[]): number[] => {
  const r = makeRand(seed, ...parts);
  return Array.from({ length: 8 }, () => r.next());
};

describe("named random streams", () => {
  it("[INV-test-vitest-pglite-5] a stream is byte-identical per seed and parts, and adding streams or draws elsewhere never changes it", () => {
    const before = draw("s1", "member", 7);
    // Another area of the dataset grows: new streams, many draws, a fork.
    const other = makeRand("s1", "plan");
    for (let i = 0; i < 1000; i++) other.next();
    makeRand("s1", "member", 8).fork("extra").int(0, 9);
    expect(draw("s1", "member", 7)).toEqual(before);
    expect(JSON.stringify(draw("s1", "member", 7))).toBe(JSON.stringify(before));
    // A different seed or part gives a different stream.
    expect(draw("s2", "member", 7)).not.toEqual(before);
    expect(draw("s1", "member", 6)).not.toEqual(before);
  });

  it("[INV-test-vitest-pglite-5] the parts are encoded injectively: joined text, number versus string and forks never collide", () => {
    expect(draw("s", "a|b")).not.toEqual(draw("s", "a", "b"));
    expect(draw("s", "ab")).not.toEqual(draw("s", "a", "b"));
    expect(draw("s", 1)).not.toEqual(draw("s", "1"));
    const forked = makeRand("s", "x").fork("y");
    const forkSeq = Array.from({ length: 8 }, () => forked.next());
    expect(forkSeq).not.toEqual(draw("s", "x", "y"));
    expect(makeRand("s", "x").fork("y").label).toBe(forked.label);
  });

  it("[INV-test-vitest-pglite-5] streams have a 128-bit state: labels whose 32-bit seeds coincide still draw differently", () => {
    // Under a 32-bit seed (FNV-1a + avalanche) these two rows collide; one stream would copy the other's data.
    expect(draw("seed", "row", 329599)).not.toEqual(draw("seed", "row", 532382));
  });

  it("a fork is independent of the parent's position", () => {
    const a = makeRand("s", "p");
    const b = makeRand("s", "p");
    b.next();
    b.next();
    expect(a.fork("child").next()).toBe(b.fork("child").next());
  });

  it("draws stay inside their ranges and never mutate their input", () => {
    const r = makeRand("bounds");
    const pool = Object.freeze([1, 2, 3, 4, 5]);
    for (let i = 0; i < 2000; i++) {
      const n = r.int(3, 7);
      expect(n >= 3 && n <= 7 && Number.isInteger(n)).toBe(true);
      const f = r.float(-1, 1);
      expect(f >= -1 && f < 1).toBe(true);
      const g = r.gauss(10, 2);
      expect(g >= 4 && g <= 16).toBe(true);
      expect(pool).toContain(r.pick(pool));
    }
    expect(r.int(5, 5)).toBe(5);
    expect(r.int(9, 2)).toBe(9);
    const shuffled = r.shuffle(pool);
    expect([...shuffled].sort()).toEqual([...pool]);
    expect(r.sample(pool, 3)).toHaveLength(3);
    expect(new Set(r.sample(pool, 10)).size).toBe(5);
    expect(r.sample(pool, -2)).toEqual([]);
  });

  it("weighted choice follows the weights and refuses bad ones", () => {
    const r = makeRand("weights");
    const counts = { a: 0, b: 0, never: 0 };
    for (let i = 0; i < 4000; i++) counts[r.weighted([["a", 3], ["b", 1], ["never", 0]] as const)]++;
    expect(counts.never).toBe(0);
    expect(counts.a / counts.b).toBeGreaterThan(2.4);
    expect(counts.a / counts.b).toBeLessThan(3.8);
    expect(() => r.weighted([])).toThrow(/empty/);
    expect(() => r.weighted([["a", -1]])).toThrow(/non-negative/);
    expect(() => r.weighted([["a", 0]])).toThrow(/zero/);
  });

  it("bool follows its probability; empty pools and non-finite arguments throw", () => {
    const r = makeRand("bool");
    let yes = 0;
    for (let i = 0; i < 4000; i++) if (r.bool(0.25)) yes++;
    expect(yes / 4000).toBeGreaterThan(0.2);
    expect(yes / 4000).toBeLessThan(0.3);
    expect(r.bool(0)).toBe(false);
    expect(() => r.pick([])).toThrow(/empty/);
    expect(() => r.int(0, Number.NaN)).toThrow(/finite/);
    expect(() => makeRand("s", Number.POSITIVE_INFINITY)).toThrow(/finite/);
    expect(() => makeRand("s", {} as unknown as string)).toThrow(/strings or numbers/);
  });

  it("round removes float dust", () => {
    expect(round(0.1 + 0.2)).toBe(0.3);
    expect(round(56.50000000000001, 1)).toBe(56.5);
    expect(round(1.005, 0)).toBe(1);
  });
});
