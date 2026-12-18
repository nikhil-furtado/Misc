// Fixture: a seeder module found by discoverSeeders (convention: <root>/<module>/seed.ts).
import { defineSeeder } from "../../../../src/index";
import type { FixtureDeps } from "../types";

export default defineSeeder<FixtureDeps>({
  id: "alpha",
  run: (ctx) => {
    for (let i = 0; i < 3; i++) ctx.deps.store.push({ table: "alpha", id: i, value: ctx.rand.int(1, 1000) });
  },
});
