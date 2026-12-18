// Seeders: one per module, run in dependency order, each with its own named random stream and the same "now".
// Seeders write through the app's real services (handed in as deps), so ledger, audit and invariant rows are the
// ones the application itself would write; a seeder's optional check() runs after every seeder has finished.
import { assertNotProduction, type EnvSource } from "../../core-config-env/src/index";
import { makeRand, type Rand } from "./rand";
import { toMs, type Instant } from "./dates";

export interface SeedCtx<D> {
  readonly id: string;
  readonly seed: string;
  /** This seeder's own stream: adding a seeder never changes another seeder's data. */
  readonly rand: Rand;
  readonly now: Date;
  readonly deps: D;
  readonly log: (message: string) => void;
}

export interface Seeder<D> {
  readonly id: string;
  readonly after: readonly string[];
  run(ctx: SeedCtx<D>): void | Promise<void>;
  check?(ctx: SeedCtx<D>): void | Promise<void>;
}

const ID = /^[a-z][a-z0-9-]*(?:\.[a-z0-9-]+)*$/;

export function defineSeeder<D>(spec: {
  id: string;
  after?: readonly string[];
  run: (ctx: SeedCtx<D>) => void | Promise<void>;
  check?: (ctx: SeedCtx<D>) => void | Promise<void>;
}): Seeder<D> {
  if (!ID.test(spec.id)) throw new Error(`defineSeeder: id must be lower-case words with dashes or dots`);
  const after = [...(spec.after ?? [])];
  if (after.includes(spec.id)) throw new Error(`seeder ${spec.id} cannot run after itself`);
  return Object.freeze({ id: spec.id, after: Object.freeze(after), run: spec.run, ...(spec.check ? { check: spec.check } : {}) });
}

/**
 * Dependency order, ties broken by id, so the order never depends on how the seeders were discovered. A duplicate
 * id, an unknown dependency or a cycle throws and names the seeders involved.
 */
export function orderSeeders<D>(seeders: readonly Seeder<D>[]): Seeder<D>[] {
  const byId = new Map<string, Seeder<D>>();
  for (const s of seeders) {
    if (byId.has(s.id)) throw new Error(`two seeders share the id ${s.id}`);
    byId.set(s.id, s);
  }
  for (const s of seeders) for (const a of s.after) if (!byId.has(a)) throw new Error(`seeder ${s.id} runs after ${a}, which is not installed`);
  const done = new Set<string>();
  const out: Seeder<D>[] = [];
  while (out.length < seeders.length) {
    const ready = [...byId.values()].filter((s) => !done.has(s.id) && s.after.every((a) => done.has(a))).sort((x, y) => (x.id < y.id ? -1 : 1));
    const first = ready[0];
    if (first === undefined) {
      const stuck = [...byId.keys()].filter((id) => !done.has(id)).sort();
      throw new Error(`seeders depend on each other in a cycle: ${stuck.join(", ")}`);
    }
    done.add(first.id);
    out.push(first);
  }
  return out;
}

export interface SeedAllOptions<D> {
  readonly seeders: readonly Seeder<D>[];
  readonly seed: string;
  readonly now: Instant;
  readonly deps: D;
  /** The environment record that names the deployment; seeding refuses production and staging. */
  readonly env: EnvSource;
  readonly log?: (message: string) => void;
}

/** Run every seeder in dependency order, then every check. Refuses outside development and test. */
export async function seedAll<D>(opts: SeedAllOptions<D>): Promise<{ readonly order: readonly string[] }> {
  assertNotProduction(opts.env, "seeding demo data");
  if (opts.seed.trim() === "") throw new Error("seedAll: seed must be a non-empty string");
  const order = orderSeeders(opts.seeders);
  const nowMs = toMs(opts.now);
  const log = opts.log ?? (() => undefined);
  const ctxOf = (s: Seeder<D>, phase: string): SeedCtx<D> => ({
    id: s.id,
    seed: opts.seed,
    rand: makeRand(opts.seed, "seeder", s.id, phase),
    now: new Date(nowMs),
    deps: opts.deps,
    log: (m) => log(`[${s.id}] ${m}`),
  });
  for (const s of order) await s.run(ctxOf(s, "run"));
  for (const s of order) {
    if (!s.check) continue;
    try {
      await s.check(ctxOf(s, "check"));
    } catch (e) {
      throw new Error(`seed check of ${s.id} failed: ${e instanceof Error ? e.message : String(e)}`, { cause: e });
    }
  }
  return { order: order.map((s) => s.id) };
}

/** Insert in chunks (both PGlite and Postgres choke on huge single inserts); an empty list is a no-op. */
export async function insertChunked<T>(rows: readonly T[], chunkSize: number, insert: (chunk: T[]) => Promise<unknown>): Promise<number> {
  if (!Number.isInteger(chunkSize) || chunkSize < 1) throw new RangeError("insertChunked: chunkSize must be a positive integer");
  let chunks = 0;
  for (let i = 0; i < rows.length; i += chunkSize) {
    await insert(rows.slice(i, i + chunkSize));
    chunks++;
  }
  return chunks;
}
