// The one type-checked usage snippet, and the offline smoke: an app with zero settings boots on local drivers.
import {
  createAppContext,
  defineCache,
  defineDriver,
  defineEvents,
  definePrefixes,
  encodeQr,
  err,
  newId,
  ok,
  qrToSvg,
  type Result,
  type SchemaLike,
} from "../src/index";

interface Notifier {
  send(message: { to: string; body: string }): Promise<Result<{ id: string }>>;
}

/** Local twin: no credentials, deterministic, keeps what it "sent" for inspection. */
export function localNotifier(): Notifier & { outbox: { to: string; body: string }[] } {
  const outbox: { to: string; body: string }[] = [];
  return {
    outbox,
    send(message) {
      if (message.to === "") return Promise.resolve(err("no recipient", false));
      outbox.push(message);
      return Promise.resolve(ok({ id: `local-${outbox.length}` }));
    },
  };
}

export const notifiers = defineDriver<Notifier>("notify", {
  default: "local",
  drivers: {
    local: { create: () => localNotifier(), describe: "messages are kept in memory (development)" },
    webhook: {
      needs: ["NOTIFY_WEBHOOK_URL", "NOTIFY_WEBHOOK_TOKEN"],
      create: () => ({ send: () => Promise.resolve(err("the webhook driver is out of scope for this example", true)) }),
    },
  },
});

const P = definePrefixes({ order: "ord" });

/** A hand-written schema; zod schemas fit SchemaLike as they are. */
const orderPlaced: SchemaLike<{ orderId: string; totalMinor: number }> = {
  safeParse(input) {
    const o = input as { orderId?: unknown; totalMinor?: unknown } | null;
    return typeof o?.orderId === "string" && Number.isInteger(o.totalMinor)
      ? { success: true, data: { orderId: o.orderId, totalMinor: o.totalMinor as number } }
      : { success: false, error: "orderId and integer totalMinor are required" };
  },
};

/** Boots with whatever settings the app's env spec parsed; with none at all it runs entirely on local drivers. */
export async function runExample(settings: Readonly<Record<string, string | undefined>> = {}) {
  const ctx = createAppContext({
    notify: notifiers.select(settings["NOTIFY_DRIVER"], settings),
    bus: defineEvents({ "order.placed": orderPlaced }),
    totals: defineCache<number>({ name: "order-totals", ttlMs: 60_000 }),
  });
  const orderId = newId(P.order);
  const notifier = ctx.services.notify.get();
  ctx.services.bus.subscribe("order.placed", async (e) => {
    if (notifier.ok) await notifier.value.send({ to: "ops", body: `order ${e.payload.orderId}` });
  });
  await ctx.services.bus.publish("order.placed", { orderId, totalMinor: 49_900 });
  const total = await ctx.services.totals.getOrLoad(orderId, () => Promise.resolve(49_900));
  const svg = qrToSvg(encodeQr(orderId, { ecc: "M" }), { title: "Order code" });
  return { orderId, total, integrations: ctx.integrations(), svgBytes: svg.length };
}
