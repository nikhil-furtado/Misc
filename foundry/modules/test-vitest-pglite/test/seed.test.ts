import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { defineSeeder, insertChunked, orderSeeders, seedAll, type Seeder } from "../src/index";
import { discoverSeeders } from "../src/server";
import type { FixtureDeps, FixtureRow } from "./fixtures/seeders/types";

const ROOT = fileURLToPath(new URL("./fixtures/seeders", import.meta.url));
const DEV = { APP_ENV: "test" };
const NOW = "2026-03-01T09:30:00+05:30";
const noop = (): void => undefined;

async function seeded(seed: string, extra: Seeder<FixtureDeps>[] = []): Promise<FixtureRow[]> {
  const store: FixtureRow[] = [];
  const found = await discoverSeeders<FixtureDeps>([ROOT]);
  await seedAll({ seeders: [...found, ...extra], seed, now: NOW, deps: { store }, env: DEV });
  return store;
}

describe("seeders", () => {
  it("[INV-test-vitest-pglite-6] seeders run in dependency order, ties by id, whatever the input order; duplicates, unknowns and cycles refuse", () => {
    const s = (id: string, after: string[] = []): Seeder<null> => defineSeeder<null>({ id, after, run: noop });
    const order = (list: Seeder<null>[]): string[] => orderSeeders(list).map((x) => x.id);
    const list = [s("c", ["a"]), s("b"), s("a"), s("d", ["c", "b"])];
    expect(order(list)).toEqual(["a", "b", "c", "d"]);
    expect(order([...list].reverse())).toEqual(["a", "b", "c", "d"]);
    expect(() => orderSeeders([s("a"), s("a")])).toThrow(/share the id a/);
    expect(() => orderSeeders([s("a", ["missing"])])).toThrow(/missing, which is not installed/);
    expect(() => orderSeeders([s("a", ["b"]), s("b", ["a"]), s("c")])).toThrow(/cycle: a, b/);
    expect(() => defineSeeder({ id: "Bad Id", run: noop })).toThrow(/lower-case/);
    expect(() => defineSeeder({ id: "self", after: ["self"], run: noop })).toThrow(/itself/);
  });

  it("[INV-test-vitest-pglite-6] seeding refuses production, staging and an ambiguous NODE_ENV, before any seeder runs", async () => {
    let ran = false;
    const seeders = [defineSeeder<null>({ id: "x", run: () => void (ran = true) })];
    for (const env of [{ APP_ENV: "production" }, { APP_ENV: "staging" }, { APP_ENV: "prod" }, { NODE_ENV: "production" }]) {
      await expect(seedAll({ seeders, seed: "s", now: NOW, deps: null, env })).rejects.toThrow(/seeding demo data is refused/);
    }
    expect(ran).toBe(false);
    await expect(seedAll({ seeders, seed: " ", now: NOW, deps: null, env: DEV })).rejects.toThrow(/seed/);
  });

  it("[INV-test-vitest-pglite-5] discovered seeders give byte-identical data per seed, and a new seeder leaves the others' rows unchanged", async () => {
    const a = await seeded("demo");
    const b = await seeded("demo");
    expect(JSON.stringify(b)).toBe(JSON.stringify(a));
    expect(JSON.stringify(await seeded("other"))).not.toBe(JSON.stringify(a));
    const grown = await seeded("demo", [defineSeeder<FixtureDeps>({ id: "aardvark", run: (ctx) => void ctx.deps.store.push({ table: "aardvark", id: 0, value: ctx.rand.int(1, 9) }) })]);
    expect(grown.filter((r) => r.table !== "aardvark")).toEqual(a);
  });

  it("discovery finds default, named and listed exports once each, skips folders without the file, and checks run after every seeder", async () => {
    const found = await discoverSeeders<FixtureDeps>([ROOT]);
    expect(found.map((s) => s.id)).toEqual(["alpha", "beta"]);
    const logs: string[] = [];
    const store: FixtureRow[] = [];
    const res = await seedAll({ seeders: found, seed: "s", now: NOW, deps: { store }, env: DEV, log: (m) => logs.push(m) });
    expect(res.order).toEqual(["alpha", "beta"]);
    expect(store.find((r) => r.table === "beta")?.value).toBeGreaterThanOrEqual(30);
    const failing = defineSeeder<FixtureDeps>({ id: "late", run: noop, check: () => { throw new Error("an invariant does not hold"); } });
    await expect(seedAll({ seeders: [...found, failing], seed: "s", now: NOW, deps: { store: [] }, env: DEV })).rejects.toThrow(/seed check of late failed: an invariant/);
    await expect(discoverSeeders([ROOT], { file: "../x.ts" })).rejects.toThrow(/plain file name/);
  });

  it("every seeder sees the same injected now and a log prefixed with its id", async () => {
    const seen: string[] = [];
    const logs: string[] = [];
    const mk = (id: string): Seeder<null> => defineSeeder<null>({ id, run: (ctx) => { seen.push(ctx.now.toISOString()); ctx.log("done"); } });
    await seedAll({ seeders: [mk("one"), mk("two")], seed: "s", now: NOW, deps: null, env: DEV, log: (m) => logs.push(m) });
    expect(seen).toEqual(["2026-03-01T04:00:00.000Z", "2026-03-01T04:00:00.000Z"]);
    expect(logs).toEqual(["[one] done", "[two] done"]);
  });

  it("insertChunked splits rows, skips an empty list and refuses a bad chunk size", async () => {
    const chunks: number[][] = [];
    expect(await insertChunked([1, 2, 3, 4, 5], 2, (c) => { chunks.push(c); return Promise.resolve(); })).toBe(3);
    expect(chunks).toEqual([[1, 2], [3, 4], [5]]);
    expect(await insertChunked([], 10, () => Promise.reject(new Error("never called")))).toBe(0);
    await expect(insertChunked([1], 0, () => Promise.resolve())).rejects.toThrow(/positive integer/);
  });
});
