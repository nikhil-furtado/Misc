// Determinism matrix: the same tests under TZ=Asia/Kolkata and TZ=UTC in declaration order, then twice in a seeded
// shuffled order (files and tests for Vitest; file order for node --test, whose runner cannot reorder the tests of a
// file). Seeds come from node:crypto and are reported, so a failing order can be replayed with the same seed.
import { randomInt } from "node:crypto";
import { runSuite } from "./tests.mjs";

export const ZONES = Object.freeze(["Asia/Kolkata", "UTC"]);

/** The four runs: [{ name, tz, seed }]. Seeds are fixed when given (tests), random otherwise. */
export function variants(seeds = [randomInt(1, 2 ** 31 - 1), randomInt(1, 2 ** 31 - 1)]) {
  return [
    { name: "TZ=Asia/Kolkata", tz: "Asia/Kolkata", seed: null },
    { name: "TZ=UTC", tz: "UTC", seed: null },
    { name: `shuffled (seed ${seeds[0]}, TZ=UTC)`, tz: "UTC", seed: seeds[0] },
    { name: `shuffled (seed ${seeds[1]}, TZ=Asia/Kolkata)`, tz: "Asia/Kolkata", seed: seeds[1] },
  ];
}

/** Run every variant over root. Returns [{ variant, run }] in order. */
export function runMatrix(home, { root, work, files, timeoutSec = 600, seeds }) {
  return variants(seeds).map((variant, i) => ({ variant, run: runSuite(home, { root, work, files, tag: `det-${i}`, tz: variant.tz, seed: variant.seed, timeoutSec }) }));
}
