import { describe, expect, it } from "vitest";
import { localNotifier, notifiers, runExample } from "../examples/usage";
import { RecordingSink, StubAdapter, TestClock, createAppContext, defineDriver, err, ok, systemClock, type DriverHandle, type DriverSpec, type PortStatus, type Result } from "../src/index";
import { notifierContract, type NotifierPort } from "./port-contract";

interface Mailer {
  deliver(to: string): Result<string>;
}
const smtp: DriverSpec<Mailer> = { needs: ["SMTP_HOST", "SMTP_PASSWORD"], create: (s) => ({ deliver: (to) => ok(`${to}@${s["SMTP_HOST"] ?? ""}`) }) };
const mail = defineDriver<Mailer>("email", {
  default: "local",
  drivers: { local: { create: () => ({ deliver: (to) => ok(`local:${to}`) }) }, smtp },
});

describe("driver selection", () => {
  it("[INV-core-ids-utils-4] missing credentials yield configured=false with the missing names, no throw and no value", () => {
    const secretish = ["sk", "live", "0123456789abcdef"].join("_");
    const handle = mail.select("smtp", { SMTP_HOST: "", SMTP_PASSWORD: undefined, SMTP_USER: secretish });
    let status: PortStatus | undefined;
    expect(() => (status = handle.status())).not.toThrow();
    expect(status).toEqual({ port: "email", driver: "smtp", configured: false, missing: ["SMTP_HOST", "SMTP_PASSWORD"], detail: expect.stringContaining("SMTP_PASSWORD") as string });
    const withValue = mail.select("smtp", { SMTP_HOST: "relay.internal", SMTP_PASSWORD: secretish });
    expect(withValue.status().configured).toBe(true);
    expect(JSON.stringify([status, withValue.status()])).not.toContain(secretish);
    expect(JSON.stringify(withValue.status())).not.toContain("relay.internal");
  });

  it("[INV-core-ids-utils-5] an unconfigured port answers a non-retryable Result and a stub outage a retryable one; neither throws", async () => {
    const r = mail.select("smtp", {}).get();
    expect(r).toEqual({ ok: false, error: expect.stringContaining("not configured") as string, retryable: false });
    const erp = new StubAdapter<{ n: number }, string>((input) => `ref-${input.n}`);
    erp.down = true;
    await expect(erp.call({ n: 1 }, "k1")).resolves.toEqual({ ok: false, error: expect.any(String) as string, retryable: true });
    erp.down = false;
    erp.failNext("rejected by provider", false);
    await expect(erp.call({ n: 1 }, "k1")).resolves.toEqual(err("rejected by provider", false));
    const boom = defineDriver<Mailer>("email", { default: "x", drivers: { x: { create: () => { throw new SyntaxError("bad host secret-value"); } } } });
    expect(() => boom.select(undefined).get()).not.toThrow();
    expect(boom.select(undefined).status()).toMatchObject({ configured: false, detail: expect.stringContaining("SyntaxError") as string });
    expect(boom.select(undefined).status().detail).not.toContain("secret-value");
  });

  it("[INV-core-ids-utils-6] an unknown driver name is reported as not configured, never replaced by the default", () => {
    const h = mail.select("smpt", { SMTP_HOST: "h", SMTP_PASSWORD: "p" });
    expect(h.driver).toBe("smpt");
    expect(h.status()).toMatchObject({ configured: false, detail: expect.stringContaining("unknown driver") as string });
    expect(h.get().ok).toBe(false);
    expect(mail.select("constructor").get().ok).toBe(false); // no prototype keys as drivers
  });

  it("an absent or blank choice selects the default, and the adapter is built once", () => {
    let built = 0;
    const counted = defineDriver<Mailer>("email", { default: "local", drivers: { local: { create: () => (built++, { deliver: () => ok("x") }) } } });
    const h = counted.select("  ");
    expect(h.driver).toBe("local");
    h.get();
    h.get();
    h.status();
    expect(built).toBe(1);
    expect(counted.names).toEqual(["local"]);
    expect(() => defineDriver<Mailer>("email", { default: "ses", drivers: { local: smtp } })).toThrow(RangeError);
  });
});

describe("AppContext", () => {
  it("collects every driver handle's status for the Integrations panel and applies test overrides", () => {
    const sink = new RecordingSink<string>();
    const handle: DriverHandle<Mailer> = mail.select("smtp", {});
    const ctx = createAppContext({ mail: handle, sink, region: "south" }, { clock: new TestClock("2026-07-13T03:30:00Z") });
    expect(ctx.integrations()).toEqual([handle.status()]);
    expect(ctx.clock.now().toISOString()).toBe("2026-07-13T03:30:00.000Z");
    const replaced = new RecordingSink<string>();
    expect(createAppContext({ sink }, { overrides: { sink: replaced } }).services.sink).toBe(replaced);
    expect(createAppContext({}).clock).toBe(systemClock);
    expect(Object.isFrozen(ctx.services)).toBe(true);
  });

  it("the example app boots with zero env vars on local drivers", async () => {
    const out = await runExample({});
    expect(out.integrations).toEqual([{ port: "notify", driver: "local", configured: true, missing: [], detail: "messages are kept in memory (development)" }]);
    expect(out.total).toBe(49_900);
    expect(out.svgBytes).toBeGreaterThan(500);
    const strict = await runExample({ NOTIFY_DRIVER: "webhook" });
    expect(strict.integrations[0]).toMatchObject({ configured: false, missing: ["NOTIFY_WEBHOOK_URL", "NOTIFY_WEBHOOK_TOKEN"] });
  });
});

describe("test doubles", () => {
  it("TestClock moves only when told", () => {
    const c = new TestClock(0);
    c.advance(1500);
    expect(c.now().getTime()).toBe(1500);
    expect(c.ms()).toBe(1500);
    c.set("2026-01-02T00:00:00Z");
    expect(c.now().toISOString()).toBe("2026-01-02T00:00:00.000Z");
    expect(() => new TestClock("not a date")).toThrow(RangeError);
  });

  it("StubAdapter replays the first answer for a repeated idempotency key and records every call", async () => {
    const erp = new StubAdapter<string, string>((input, n) => `${input}-${n}`);
    expect(await erp.call("a", "key-1")).toEqual(ok("a-1"));
    expect(await erp.call("a", "key-1")).toEqual(ok("a-1"));
    expect(await erp.call("b")).toEqual(ok("b-3"));
    expect(erp.calls.map((c) => c.key)).toEqual(["key-1", "key-1", undefined]);
  });

  it("RecordingSink records, has the outage switch, and clears", async () => {
    const sink = new RecordingSink<{ to: string }>();
    expect(await sink.send({ to: "a" })).toEqual(ok(undefined));
    sink.down = true;
    expect(await sink.send({ to: "b" })).toMatchObject({ ok: false, retryable: true });
    expect(sink.sent).toEqual([{ to: "a" }]);
    sink.clear();
    expect(sink.sent).toEqual([]);
  });
});

/** The same contract suite against the local twin and the stub, as a customising app would run it for its own adapter. */
notifierContract("local driver", () => {
  const local = localNotifier();
  let down = false;
  const port: NotifierPort = { send: async (m) => (down ? err("local outbox unavailable", true) : local.send(m)) };
  const selected = notifiers.select(undefined).get();
  expect(selected.ok).toBe(true);
  return { port, setDown: (d) => (down = d) };
});
notifierContract("stub adapter", () => {
  const stub = new StubAdapter<{ to: string; body: string }, { id: string }>((m, n) => {
    if (m.to === "") throw new Error("no recipient");
    return { id: `stub-${n}` };
  });
  return { port: { send: (m) => stub.call(m) }, setDown: (d) => (stub.down = d) };
});
