// Test worlds: named factories that build the fixtures a test needs (an organisation, a member, a plan) through
// the app's real services, each later factory seeing the earlier results, with per-test overrides.
import { makeRand, type Rand } from "./rand";
import { toMs, type Instant } from "./dates";

export interface WorldCtx<D, W> {
  readonly name: string;
  readonly deps: D;
  /** This factory's own stream (seed, "world", name): adding a factory never changes another's data. */
  readonly rand: Rand;
  readonly now: Date;
  /** Everything built so far, in declaration order. */
  readonly world: Readonly<W>;
}

export type Factory<D, W, T> = (ctx: WorldCtx<D, W>) => T | Promise<T>;

type Overrides<D, W> = { readonly [K in keyof W]?: W[K] | Factory<D, Partial<W>, W[K]> };

export interface MakeWorldOptions<D, W> {
  readonly deps: D;
  readonly now: Instant;
  readonly seed?: string;
  readonly overrides?: Overrides<D, W>;
}

export interface WorldBuilder<D, W> {
  /** Add a named factory; its result is typed for every later factory and for the test. */
  with<K extends string, T>(name: K extends keyof W ? never : K, factory: Factory<D, W, T>): WorldBuilder<D, W & { readonly [P in K]: T }>;
  /** Build the world. An override replaces a factory: a value is used as is, a function is called instead. */
  make(opts: MakeWorldOptions<D, W>): Promise<W>;
  readonly names: readonly string[];
}

function builder<D, W>(steps: readonly (readonly [string, Factory<D, never, unknown>])[]): WorldBuilder<D, W> {
  return {
    names: steps.map(([n]) => n),
    with(name, factory) {
      if (typeof name !== "string" || name === "" || steps.some(([n]) => n === name)) throw new Error(`world factory names must be unique and non-empty`);
      return builder([...steps, [name, factory as unknown as Factory<D, never, unknown>]]);
    },
    async make(opts) {
      const nowMs = toMs(opts.now);
      const seed = opts.seed ?? "world";
      const overrides = (opts.overrides ?? {}) as Record<string, unknown>;
      for (const k of Object.keys(overrides)) if (!steps.some(([n]) => n === k)) throw new Error(`override ${k} names no factory`);
      const world: Record<string, unknown> = {};
      for (const [name, factory] of steps) {
        const ctx = { name, deps: opts.deps, rand: makeRand(seed, "world", name), now: new Date(nowMs), world: Object.freeze({ ...world }) } as unknown as WorldCtx<D, never>;
        const o = overrides[name];
        world[name] = o === undefined ? await factory(ctx) : typeof o === "function" ? await (o as (c: unknown) => unknown)(ctx) : o;
      }
      return world as W;
    },
  };
}

/** Start an empty world builder for services of type D. */
export function defineWorld<D>(): WorldBuilder<D, Record<never, never>> {
  return builder<D, Record<never, never>>([]);
}
