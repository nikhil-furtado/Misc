// Fixture: a seeder that runs after alpha and checks what it wrote, exported as a list and by name.
import { defineSeeder } from "../../../../src/index";
import type { FixtureDeps } from "../types";

export const betaSeeder = defineSeeder<FixtureDeps>({
  id: "beta",
  after: ["alpha"],
  run: (ctx) => {
    const alphas = ctx.deps.store.filter((r) => r.table === "alpha").length;
    ctx.deps.store.push({ table: "beta", id: 0, value: alphas * 10 + ctx.rand.int(0, 9) });
  },
  check: (ctx) => {
    if (!ctx.deps.store.some((r) => r.table === "beta")) throw new Error("beta wrote nothing");
  },
});

export const seeders = [betaSeeder];
