// Contract suites: one behaviour, run against every adapter. A customisation supplies an adapter and calls the suite.
import { describe, expect, it } from "vitest";
import type { CacheDriver, Result } from "../src/index";

/** The shape every notifier-like port in the examples shares: send returns a Result and never throws. */
export interface NotifierPort {
  send(message: { to: string; body: string }): Promise<Result<{ id: string }>>;
}

export function notifierContract(label: string, make: () => { port: NotifierPort; setDown: (down: boolean) => void }): void {
  describe(`notifier contract: ${label}`, () => {
    it("sends and answers ok with an id", async () => {
      const { port } = make();
      const r = await port.send({ to: "someone", body: "hello" });
      expect(r.ok).toBe(true);
      if (r.ok) expect(r.value.id.length).toBeGreaterThan(0);
    });
    it("an outage is a retryable Result, never a throw", async () => {
      const { port, setDown } = make();
      setDown(true);
      await expect(port.send({ to: "someone", body: "hello" })).resolves.toEqual({ ok: false, error: expect.any(String) as string, retryable: true });
      setDown(false);
      expect((await port.send({ to: "someone", body: "again" })).ok).toBe(true);
    });
    it("a rejected message is a non-retryable Result", async () => {
      const { port } = make();
      const r = await port.send({ to: "", body: "hello" });
      expect(r).toMatchObject({ ok: false, retryable: false });
    });
  });
}

/** Every CacheDriver (memory, Redis, an app's own) must pass this. */
export function cacheDriverContract(label: string, make: () => Promise<CacheDriver> | CacheDriver, options: { skip?: string } = {}): void {
  describe.skipIf(options.skip !== undefined)(`cache driver contract: ${label}${options.skip ? ` (skipped: ${options.skip})` : ""}`, () => {
    it("stores, reads back, overwrites and deletes", async () => {
      const d = await make();
      expect(await d.get("c:k1")).toBeUndefined();
      await d.set("c:k1", "one", 60_000);
      expect(await d.get("c:k1")).toBe("one");
      await d.set("c:k1", "two", 60_000);
      expect(await d.get("c:k1")).toBe("two");
      await d.del("c:k1");
      expect(await d.get("c:k1")).toBeUndefined();
    });
    it("delPrefix removes only keys under the prefix, glob characters included", async () => {
      const d = await make();
      await d.set("a*:1", "x", 60_000);
      await d.set("a*:2", "y", 60_000);
      await d.set("ab:1", "z", 60_000);
      await d.delPrefix("a*:");
      expect(await d.get("a*:1")).toBeUndefined();
      expect(await d.get("a*:2")).toBeUndefined();
      expect(await d.get("ab:1")).toBe("z");
      await d.delPrefix("ab:");
    });
  });
}
