// Typed in-process event bus: every publish is validated against its schema, every subscriber is isolated, events
// carry a monotonic seq, a bounded ring buffer serves replay (since(seq)), transient events stream but are never
// buffered or forwarded, and adapters forward the rest to a broker or an outbox.
import { systemClock, type Clock } from "./ports";

/** Anything with a zod-style safeParse: zod schemas fit as they are. */
export interface SchemaLike<T> {
  safeParse(input: unknown): { success: true; data: T } | { success: false; error: unknown };
}

type Payloads<S> = { [K in keyof S]: S[K] extends SchemaLike<infer T> ? T : never };

export interface BusEvent<N extends string = string, P = unknown> {
  seq: number;
  name: N;
  payload: P;
  /** ISO-8601 time of publication, from the bus clock. */
  at: string;
  transient: boolean;
}

/** Forwards durable (non-transient) events elsewhere: a broker, an outbox writer, a log. */
export interface BusAdapter {
  name: string;
  forward(event: BusEvent): Promise<void> | void;
}

type Handler<E> = (event: E) => Promise<void> | void;
type EventOf<E, K extends keyof E & string> = BusEvent<K, E[K]>;

export interface EventBus<E extends Record<string, unknown>> {
  /** Validates, assigns seq, delivers a frozen copy to every subscriber and adapter, and resolves once they settle. Throws TypeError on an invalid payload. */
  publish<K extends keyof E & string>(name: K, payload: E[K]): Promise<EventOf<E, K>>;
  subscribe<K extends keyof E & string>(name: K | "*", fn: Handler<EventOf<E, K>>): () => void;
  /** Buffered events after `seq`, oldest first. `gap` is true when some were evicted: the reader must resync. */
  since(seq: number): { events: BusEvent<keyof E & string>[]; gap: boolean };
  use(adapter: BusAdapter): () => void;
  readonly lastSeq: number;
}

export interface EventsOptions<S> {
  /** Event names that stream to subscribers but never enter the ring or reach adapters (progress ticks, token deltas). */
  transient?: readonly (keyof S & string)[];
  /** Ring buffer size. Default 300. */
  ringSize?: number;
  clock?: Clock;
  /** Start after this seq (e.g. the highest one already persisted). Default 0. */
  startSeq?: number;
  /** Told about a subscriber or adapter that threw; the publisher and the other subscribers never are. */
  onError?: (error: unknown, context: { event: BusEvent; target: string }) => void;
  /** A subscriber or adapter still running after this many ms is reported to onError and publish stops waiting for it. Default: wait. */
  deliveryTimeoutMs?: number;
}

/** Freezes a value and everything it holds, so one subscriber cannot change what the others and later readers see. */
function deepFreeze<T>(value: T): T {
  if (typeof value === "object" && value !== null && !Object.isFrozen(value)) {
    Object.freeze(value);
    for (const key of Reflect.ownKeys(value)) deepFreeze((value as Record<PropertyKey, unknown>)[key]);
  }
  return value;
}

/** defineEvents({ "order.paid": z.object({...}) }) -> a bus whose publish only accepts those names and payloads. */
export function defineEvents<S extends Record<string, SchemaLike<unknown>>>(
  schemas: S,
  options: EventsOptions<S> = {},
): EventBus<Payloads<S>> {
  type E = Payloads<S>;
  const ringSize = options.ringSize ?? 300;
  if (!Number.isInteger(ringSize) || ringSize < 1) throw new RangeError("ringSize must be a positive integer");
  const clock = options.clock ?? systemClock;
  const transient = new Set<string>(options.transient ?? []);
  for (const t of transient) if (!Object.hasOwn(schemas, t)) throw new RangeError(`transient event ${t} has no schema`);
  const ring: BusEvent[] = [];
  const handlers = new Map<string, Set<Handler<BusEvent>>>();
  const adapters = new Set<BusAdapter>();
  let seq = options.startSeq ?? 0;
  if (!Number.isSafeInteger(seq) || seq < 0) throw new RangeError("startSeq must be a whole number from 0");
  const deadline = options.deliveryTimeoutMs;
  if (deadline !== undefined && !(Number.isFinite(deadline) && deadline > 0)) throw new RangeError("deliveryTimeoutMs must be a positive number");
  let evictedThrough = seq; // everything at or below this seq is no longer buffered

  const report = (error: unknown, event: BusEvent, target: string): void => {
    try {
      options.onError?.(error, { event, target });
    } catch {
      /* the error reporter itself is isolated too */
    }
  };
  const isolate = (event: BusEvent, target: string, run: () => Promise<void> | void): Promise<void> => {
    let done: Promise<void>;
    try {
      done = Promise.resolve(run()).catch((e: unknown) => report(e, event, target));
    } catch (e) {
      report(e, event, target);
      return Promise.resolve();
    }
    if (deadline === undefined) return done;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const late = new Promise<void>((resolve) => {
      timer = setTimeout(() => {
        report(new Error(`${target} did not settle within ${deadline} ms`), event, target);
        resolve();
      }, deadline);
    });
    return Promise.race([done, late]).finally(() => clearTimeout(timer));
  };

  return {
    get lastSeq() {
      return seq;
    },
    async publish(name, payload) {
      const schema = Object.hasOwn(schemas, name) ? schemas[name] : undefined;
      if (!schema) throw new TypeError(`unknown event ${String(name)}`);
      const parsed = schema.safeParse(payload);
      if (!parsed.success) throw new TypeError(`invalid payload for event ${name}`, { cause: parsed.error });
      let data: unknown;
      try {
        data = deepFreeze(structuredClone(parsed.data)); // the publisher's object stays its own and unfrozen
      } catch (e) {
        throw new TypeError(`payload for event ${name} is not plain data`, { cause: e });
      }
      const event = deepFreeze({ seq: ++seq, name, payload: data, at: clock.now().toISOString(), transient: transient.has(name) }) as EventOf<E, typeof name>;
      const general = event as BusEvent;
      if (!general.transient) {
        ring.push(general);
        while (ring.length > ringSize) evictedThrough = ring.shift()?.seq ?? evictedThrough;
      }
      const targets = [...(handlers.get(name) ?? []), ...(handlers.get("*") ?? [])];
      const work = targets.map((fn, i) => isolate(general, `subscriber ${i + 1} of ${name}`, () => fn(general)));
      if (!general.transient) for (const a of adapters) work.push(isolate(general, `adapter ${a.name}`, () => a.forward(general)));
      await Promise.all(work);
      return event;
    },
    subscribe(name, fn) {
      if (name !== "*" && !Object.hasOwn(schemas, name)) throw new TypeError(`unknown event ${String(name)}`);
      const set = handlers.get(name) ?? new Set<Handler<BusEvent>>();
      const h = fn as unknown as Handler<BusEvent>;
      set.add(h);
      handlers.set(name, set);
      return () => void set.delete(h);
    },
    since(after) {
      // A malformed cursor (NaN from a bad Last-Event-ID) is never "up to date": the reader must resync.
      if (!Number.isSafeInteger(after)) return { events: [...ring], gap: true };
      return { events: ring.filter((e) => e.seq > after), gap: after < evictedThrough };
    },
    use(adapter) {
      adapters.add(adapter);
      return () => void adapters.delete(adapter);
    },
  };
}
