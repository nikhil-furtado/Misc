// Named deterministic random streams for seed data and test worlds. One global generator makes a dataset fragile
// (one added row shifts every later draw), so each purpose gets its own stream, named by what it generates
// (makeRand(seed, "member", 7, "plan")): work added elsewhere leaves it byte-identical. The parts are encoded
// injectively (("a|b") and ("a", "b") differ) and hashed to a 128-bit state.

export type SeedPart = string | number;

export interface Rand {
  readonly label: string; // the encoded parts, for debugging
  next(): number; // uniform in [0, 1)
  int(min: number, max: number): number; // uniform integer in [min, max], both ends; max <= min gives min
  float(min: number, max: number): number; // uniform in [min, max)
  pick<T>(items: readonly T[]): T; // throws on an empty pool
  weighted<T>(entries: readonly (readonly [T, number])[]): T; // weights finite, >= 0, need not sum to 1
  bool(probability: number): boolean;
  shuffle<T>(items: readonly T[]): T[]; // Fisher-Yates on a copy
  sample<T>(items: readonly T[], count: number): T[]; // without replacement; fewer only when the pool is short
  gauss(mean: number, sd: number): number; // normal, clamped to 3 standard deviations (no absurd outliers)
  fork(...parts: SeedPart[]): Rand; // a child stream: a nested loop cannot disturb its parent's sequence
}

function encodePart(p: SeedPart): string {
  if (typeof p === "number") {
    if (!Number.isFinite(p)) throw new RangeError("makeRand: a numeric part must be finite");
    return `n${String(p)};`;
  }
  if (typeof p !== "string") throw new TypeError("makeRand: parts are strings or numbers");
  return `s${p.length}:${p};`;
}

/** cyrb128: four 32-bit words from the label, so distinct streams do not share a 2^32 seed space. */
function cyrb128(input: string): [number, number, number, number] {
  let h1 = 1779033703, h2 = 3144134277, h3 = 1013904242, h4 = 2773480762;
  for (let i = 0; i < input.length; i++) {
    const k = input.charCodeAt(i);
    h1 = h2 ^ Math.imul(h1 ^ k, 597399067);
    h2 = h3 ^ Math.imul(h2 ^ k, 2869860233);
    h3 = h4 ^ Math.imul(h3 ^ k, 951274213);
    h4 = h1 ^ Math.imul(h4 ^ k, 2716044179);
  }
  h1 = Math.imul(h3 ^ (h1 >>> 18), 597399067);
  h2 = Math.imul(h4 ^ (h2 >>> 22), 2869860233);
  h3 = Math.imul(h1 ^ (h3 >>> 17), 951274213);
  h4 = Math.imul(h2 ^ (h4 >>> 19), 2716044179);
  h1 ^= h2 ^ h3 ^ h4;
  return [h1 >>> 0, (h2 ^ h1) >>> 0, (h3 ^ h1) >>> 0, (h4 ^ h1) >>> 0];
}

/** sfc32 over a 128-bit state: small, fast and identical on every Node version (Math.random is none of those). */
function sfc32([a0, b0, c0, d0]: [number, number, number, number]): () => number {
  let a = a0, b = b0, c = c0, d = d0;
  const next = (): number => {
    const t = (((a + b) | 0) + d) | 0;
    d = (d + 1) | 0;
    a = b ^ (b >>> 9);
    b = (c + (c << 3)) | 0;
    c = (c << 21) | (c >>> 11);
    c = (c + t) | 0;
    return (t >>> 0) / 4294967296;
  };
  for (let i = 0; i < 12; i++) next(); // mix the seed words before the first draw
  return next;
}

function finite(name: string, ...values: number[]): void {
  for (const v of values) if (!Number.isFinite(v)) throw new RangeError(`rand.${name}: arguments must be finite numbers`);
}

function fromLabel(label: string): Rand {
  const next = sfc32(cyrb128(label));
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
