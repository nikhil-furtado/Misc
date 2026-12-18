import { oklchToHex } from "../src/index";

// A seeded PRNG for property tests (mulberry32), so every run sees the same cases in any order or time zone.
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A seed colour from one of the families the solver must survive: near-white, near-black, yellow, mid-tone, any. */
export function seedColor(rng: () => number, family: number): { l: number; c: number; h: number } {
  const r = (lo: number, hi: number): number => lo + (hi - lo) * rng();
  switch (family % 5) {
    case 0: return { l: r(0.94, 1), c: r(0, 0.03), h: r(0, 360) };
    case 1: return { l: r(0, 0.1), c: r(0, 0.05), h: r(0, 360) };
    case 2: return { l: r(0.78, 0.97), c: r(0.1, 0.22), h: r(85, 110) };
    case 3: return { l: r(0.45, 0.68), c: r(0, 0.25), h: r(0, 360) };
    default: return { l: r(0, 1), c: r(0, 0.37), h: r(0, 360) };
  }
}

/** The same families as '#RRGGBB' (gamut-mapped), for seeds and backgrounds. */
export function seedHex(rng: () => number, family: number): string {
  const c = seedColor(rng, family);
  return oklchToHex(c.l, c.c, c.h);
}
