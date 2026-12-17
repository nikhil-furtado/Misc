import { describe, expect, it } from "vitest";
import { z } from "zod";
import { TestClock, defineEvents, type BusAdapter, type BusEvent } from "../src/index";

const schemas = {
  "order.paid": z.object({ orderId: z.string().min(1), amountMinor: z.number().int().nonnegative() }),
  "order.cancelled": z.object({ orderId: z.string(), reason: z.string().optional() }),
  "run.progress": z.object({ step: z.number().int(), of: z.number().int() }),
};
const makeBus = (ringSize = 300) =>
  defineEvents(schemas, { transient: ["run.progress"], ringSize, clock: new TestClock("2026-07-13T03:30:00Z") });

describe("typed event bus", () => {
  it("delivers a validated payload with seq, time and name to name and wildcard subscribers", async () => {
    const bus = makeBus();
    const got: BusEvent[] = [];
    bus.subscribe("order.paid", (e) => void got.push(e));
    bus.subscribe("*", (e) => void got.push(e));
    const e = await bus.publish("order.paid", { orderId: "o1", amountMinor: 100 });
    expect(e).toEqual({ seq: 1, name: "order.paid", payload: { orderId: "o1", amountMinor: 100 }, at: "2026-07-13T03:30:00.000Z", transient: false });
    expect(got).toEqual([e, e]);
    expect(bus.lastSeq).toBe(1);
  });

  it("[INV-core-ids-utils-12] an invalid payload is rejected before anything is delivered, buffered or numbered", async () => {
    const bus = makeBus();
    const got: unknown[] = [];
    bus.subscribe("*", (e) => void got.push(e));
    const forwarded: unknown[] = [];
    bus.use({ name: "outbox", forward: (e) => void forwarded.push(e) });
    const bad = { orderId: "", amountMinor: 1.5 };
    await expect(bus.publish("order.paid", bad)).rejects.toThrow(TypeError);
    await expect(bus.publish("order.paid", bad)).rejects.toMatchObject({ cause: expect.anything() as unknown });
    expect(got).toEqual([]);
    expect(forwarded).toEqual([]);
    expect(bus.since(0)).toEqual({ events: [], gap: false });
    expect(bus.lastSeq).toBe(0);
    await expect((bus.publish as (n: string, p: unknown) => Promise<unknown>)("order.shipped", {})).rejects.toThrow(/unknown event/);
    expect(() => (bus.subscribe as (n: string, f: () => void) => void)("order.shipped", () => undefined)).toThrow(TypeError);
  });

  it("[INV-core-ids-utils-10] a throwing or rejecting subscriber or adapter never breaks the publisher or the others", async () => {
    const errors: string[] = [];
    const bus = defineEvents(schemas, { onError: (_e, c) => void errors.push(c.target) });
    const got: number[] = [];
    bus.subscribe("order.paid", () => {
      throw new Error("sync failure");
    });
    bus.subscribe("order.paid", () => Promise.reject(new Error("async failure")));
    bus.subscribe("order.paid", (e) => void got.push(e.seq));
    bus.use({ name: "broker", forward: () => Promise.reject(new Error("broker down")) });
    await expect(bus.publish("order.paid", { orderId: "o1", amountMinor: 1 })).resolves.toMatchObject({ seq: 1 });
    await expect(bus.publish("order.paid", { orderId: "o2", amountMinor: 2 })).resolves.toMatchObject({ seq: 2 });
    expect(got).toEqual([1, 2]);
    expect(errors).toHaveLength(6);
    expect(errors).toContain("adapter broker");
    const noisy = defineEvents(schemas, { onError: () => { throw new Error("reporter broken"); } });
    noisy.subscribe("order.paid", () => { throw new Error("x"); });
    await expect(noisy.publish("order.paid", { orderId: "o", amountMinor: 0 })).resolves.toMatchObject({ seq: 1 });
  });

  it("[INV-core-ids-utils-11] transient events stream to subscribers but never enter the ring or reach an adapter", async () => {
    const bus = makeBus(2);
    const streamed: string[] = [];
    const forwarded: string[] = [];
    bus.subscribe("*", (e) => void streamed.push(e.name));
    bus.use({ name: "outbox", forward: (e) => void forwarded.push(e.name) });
    await bus.publish("order.paid", { orderId: "o1", amountMinor: 1 });
    for (let step = 1; step <= 5; step++) await bus.publish("run.progress", { step, of: 5 });
    await bus.publish("order.cancelled", { orderId: "o1" });
    expect(streamed).toHaveLength(7);
    expect(forwarded).toEqual(["order.paid", "order.cancelled"]);
    const { events, gap } = bus.since(0);
    expect(events.map((e) => [e.seq, e.name])).toEqual([[1, "order.paid"], [7, "order.cancelled"]]);
    expect(gap).toBe(false); // the ticks consumed seq numbers but crowded nothing out
  });

  it("ring buffer evicts the oldest and since(seq) reports the gap at its boundaries", async () => {
    const bus = makeBus(3);
    for (let i = 1; i <= 5; i++) await bus.publish("order.paid", { orderId: `o${i}`, amountMinor: i });
    const seqs = (after: number) => bus.since(after).events.map((e) => e.seq);
    expect(seqs(0)).toEqual([3, 4, 5]);
    expect(bus.since(0).gap).toBe(true);
    expect(bus.since(1).gap).toBe(true); // 2 was evicted
    expect(bus.since(2)).toMatchObject({ gap: false });
    expect(seqs(2)).toEqual([3, 4, 5]);
    expect(seqs(4)).toEqual([5]);
    expect(bus.since(5)).toEqual({ events: [], gap: false });
    expect(bus.since(99)).toEqual({ events: [], gap: false });
    for (const bad of [Number.NaN, 2.5, Number.POSITIVE_INFINITY]) expect(bus.since(bad)).toMatchObject({ gap: true }); // never "up to date"
    expect(seqs(Number.NaN)).toEqual([3, 4, 5]);
  });

  it("starts after a persisted seq, unsubscribes, detaches adapters and checks its options", async () => {
    const bus = defineEvents(schemas, { startSeq: 41 });
    const got: number[] = [];
    const off = bus.subscribe("order.paid", (e) => void got.push(e.seq));
    const adapter: BusAdapter = { name: "x", forward: (e) => void got.push(-e.seq) };
    const detach = bus.use(adapter);
    await bus.publish("order.paid", { orderId: "a", amountMinor: 0 });
    off();
    detach();
    await bus.publish("order.paid", { orderId: "b", amountMinor: 0 });
    expect(got).toEqual([42, -42]);
    expect(bus.since(40).gap).toBe(true);
    expect(() => defineEvents(schemas, { ringSize: 0 })).toThrow(RangeError);
    for (const startSeq of [Number.NaN, -1, 1.5]) expect(() => defineEvents(schemas, { startSeq })).toThrow(RangeError);
    expect(() => defineEvents(schemas, { deliveryTimeoutMs: 0 })).toThrow(RangeError);
    expect(() => defineEvents(schemas, { transient: ["nope" as "run.progress"] })).toThrow(RangeError);
  });

  it("delivers the parsed payload (schema transforms apply) and accepts any safeParse-shaped schema", async () => {
    const bus = defineEvents({ trimmed: z.object({ name: z.string().trim() }) });
    expect((await bus.publish("trimmed", { name: "  a  " })).payload).toEqual({ name: "a" });
    const plain = defineEvents({ ping: { safeParse: (x: unknown) => (x === "pong" ? { success: true as const, data: "pong" as const } : { success: false as const, error: "no" }) } });
    expect((await plain.publish("ping", "pong")).payload).toBe("pong");
  });

  it("a subscriber cannot change what others and later readers see, and a hung one is cut off by deliveryTimeoutMs", async () => {
    const errors: string[] = [];
    const bus = defineEvents(schemas, { deliveryTimeoutMs: 30, onError: (_e, { target }) => void errors.push(target) });
    const mine = { orderId: "o1", amountMinor: 5 };
    bus.subscribe("order.paid", (e) => {
      (e.payload as { amountMinor: number }).amountMinor = 999; // throws: the event is frozen
    });
    const seen: number[] = [];
    bus.subscribe("order.paid", (e) => void seen.push(e.payload.amountMinor));
    bus.subscribe("order.cancelled", () => new Promise<void>(() => undefined)); // never settles
    await bus.publish("order.paid", mine);
    expect(seen).toEqual([5]);
    expect(bus.since(0).events[0]?.payload).toEqual({ orderId: "o1", amountMinor: 5 });
    mine.amountMinor = 7; // the publisher's own object stays its own, unfrozen
    expect(bus.since(0).events[0]?.payload).toEqual({ orderId: "o1", amountMinor: 5 });
    const started = Date.now();
    await bus.publish("order.cancelled", { orderId: "o1" });
    expect(Date.now() - started).toBeLessThan(5_000);
    expect(errors).toEqual(["subscriber 1 of order.paid", "subscriber 1 of order.cancelled"]);
    const fns = defineEvents({ any: { safeParse: (x: unknown) => ({ success: true as const, data: x }) } });
    await expect(fns.publish("any", { f: () => 1 })).rejects.toThrow(TypeError);
    expect(fns.lastSeq).toBe(0);
    // Nested objects and arrays are frozen too, not only the top level.
    const nested = { order: { lines: [{ sku: "a", qty: 1 }], meta: { tags: ["x"] } } };
    fns.subscribe("any", (e) => {
      const p = e.payload as typeof nested;
      const line = p.order.lines[0];
      if (line) line.qty = 99;
      p.order.meta.tags.push("y");
      p.order.lines.push({ sku: "b", qty: 2 });
    });
    const after: unknown[] = [];
    fns.subscribe("any", (e) => void after.push(e.payload));
    await fns.publish("any", nested);
    expect(after).toEqual([{ order: { lines: [{ sku: "a", qty: 1 }], meta: { tags: ["x"] } } }]);
    expect(fns.since(0).events[0]?.payload).toEqual({ order: { lines: [{ sku: "a", qty: 1 }], meta: { tags: ["x"] } } });
  });

  it("types: publish of an unknown name fails, and the payload type is inferred from the schema", async () => {
    const bus = makeBus();
    // @ts-expect-error unknown event name
    await expect(bus.publish("order.unknown", {})).rejects.toThrow(TypeError);
    // @ts-expect-error amountMinor must be a number
    await expect(bus.publish("order.paid", { orderId: "o", amountMinor: "1" })).rejects.toThrow(TypeError);
    bus.subscribe("order.paid", (e) => {
      const minor: number = e.payload.amountMinor;
      // @ts-expect-error the payload has no such field
      void e.payload.missing;
      void minor;
    });
    expect(bus.lastSeq).toBe(0);
  });
});
