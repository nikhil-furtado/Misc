// Named deterministic random streams for seed data and test worlds.
//
// One global generator makes a dataset fragile: adding one row shifts every later draw and rewrites everything
// after it. Each purpose therefore gets its own stream, named by what it generates (makeRand(seed, "member", 7,
// "plan")), so work added in one area leaves every other stream byte-identical, and one row can be regenerated
// alone. Streams are derived from an injective encoding of the parts: ("a|b") and ("a", "b") are different streams.

export type SeedPart = string | number;

export interface Rand {
  readonly label: string; // the encoded parts, for debugging
  next(): number; // uniform in [0, 1)
  int(min: number, max: number): number; // uniform integer in [min, max], both ends; max <= min gives min
  float(min: number, max: number): number; // uniform in [min, max)
  pick<T>(items: readonly T[]): T; // throws on an empty pool
  /** Weighted choice; weights need not sum to 1 and must be finite and non-negative. */
  weighted<T>(entries: readonly (readonly [T, number])[]): T;
  bool(probability: number): boolean;
  /** Fisher-Yates on a copy; the input is never mutated. */
  shuffle<T>(items: readonly T[]): T[];
  /** Without replacement; fewer than `count` only when the pool is short. */
  sample<T>(items: readonly T[], count: number): T[];
  /** A normal deviate clamped to 3 standard deviations, so demo data has no absurd outliers. */
  gauss(mean: number, sd: number): number;
  /** A child stream: a nested loop cannot disturb its parent's sequence. */
  fork(...parts: SeedPart[]): Rand;
}

function encodePart(p: SeedPart): string {
  if (typeof p === "number") {
    if (!Number.isFinite(p)) throw new RangeError("makeRand: a numeric part must be finite");
    return `n${String(p)};`;
  }
  if (typeof p !== "string") throw new TypeError("makeRand: parts are strings or numbers");
  return `s${p.length}:${p};`;
}

/** 32-bit FNV-1a over UTF-16 code units, then a final avalanche so near labels give far seeds. */
function hash32(input: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  h ^= h >>> 16;
  h = Math.imul(h, 0x85ebca6b) >>> 0;
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35) >>> 0;
  return (h ^ (h >>> 16)) >>> 0;
}

/** Mulberry32: small, fast and identical on every Node version (Math.random is none of those). */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function finite(name: string, ...values: number[]): void {
  for (const v of values) if (!Number.isFinite(v)) throw new RangeError(`rand.${name}: arguments must be finite numbers`);
}

function fromLabel(label: string): Rand {
  const next = mulberry32(hash32(label));
  const self: Rand = {
    label,
    next,
    int(min, max) {
      finite("int", min, max);
      const lo = Math.ceil(min);
      const hi = Math.floor(max);
      if (hi <= lo) return lo;
      return lo + Math.floor(next() * (hi - lo + 1));
    },
    float(min, max) {
      finite("float", min, max);
      return min + next() * (max - min);
    },
    pick(items) {
      if (items.length === 0) throw new RangeError("rand.pick: empty pool");
      return items[Math.floor(next() * items.length)] as (typeof items)[number];
    },
    weighted(entries) {
      if (entries.length === 0) throw new RangeError("rand.weighted: empty pool");
      let total = 0;
      for (const [, w] of entries) {
        if (!Number.isFinite(w) || w < 0) throw new RangeError("rand.weighted: weights must be finite and non-negative");
        total += w;
      }
      if (total === 0) throw new RangeError("rand.weighted: every weight is zero");
      let roll = next() * total;
      for (const [value, w] of entries) {
        roll -= w;
        if (roll < 0) return value;
      }
      return (entries[entries.length - 1] as readonly [(typeof entries)[number][0], number])[0];
    },
    bool(probability) {
      finite("bool", probability);
      return next() < probability;
    },
    shuffle(items) {
      const out = [...items];
      for (let i = out.length - 1; i > 0; i--) {
        const j = Math.floor(next() * (i + 1));
        const tmp = out[i] as (typeof out)[number];
        out[i] = out[j] as (typeof out)[number];
        out[j] = tmp;
      }
      return out;
    },
    sample(items, count) {
      return self.shuffle(items).slice(0, Math.max(0, Math.floor(count)));
    },
    gauss(mean, sd) {
      finite("gauss", mean, sd);
      const u1 = Math.max(next(), 1e-12); // log(0) is -Infinity
      const u2 = next();
      const z = Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
      return mean + sd * Math.max(-3, Math.min(3, z));
    },
    fork(...parts) {
      return fromLabel(label + "/" + parts.map(encodePart).join(""));
    },
  };
  return self;
}

/** A named stream: the same seed and parts always give the same sequence; different parts give independent ones. */
export function makeRand(seed: SeedPart, ...parts: SeedPart[]): Rand {
  return fromLabel([seed, ...parts].map(encodePart).join(""));
}

/** Round to `places` decimals without float dust. */
export function round(value: number, places = 2): number {
  const factor = 10 ** places;
  return Math.round(value * factor) / factor;
}
