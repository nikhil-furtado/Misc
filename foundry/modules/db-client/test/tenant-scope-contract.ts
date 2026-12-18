// The shared tenant-scope contract. tenancy-app-scoped and tenancy-rls run it against their real runners; db-client
// runs it against an in-memory fake (test/tenant-scope.test.ts). A harness adapts a runner to these few operations.
import { describe, expect, it } from "vitest";
import type { TenantRunner } from "../src/index";

export interface TenantScopeHarness<Tx> {
  readonly runner: TenantRunner<Tx>;
  /** Inserts a row owned by the transaction's tenant. */
  insert(tx: Tx, note: string): Promise<void>;
  /** The notes visible inside the transaction. */
  list(tx: Tx): Promise<string[]>;
  /** A read made outside any tenant run: must reject. */
  unscopedList(): Promise<unknown>;
  /** The tenant setting the transaction's connection carries (null when none). */
  currentTenant(tx: Tx): Promise<string | null>;
  /** The tenant setting a pooled connection carries outside any run, sampled across the pool (all must be null). */
  settingsOutside(): Promise<readonly (string | null)[]>;
  close(): Promise<void>;
}

export function runTenantScopeContract<Tx>(name: string, make: () => Promise<TenantScopeHarness<Tx>>): void {
  describe(`tenant-scope contract: ${name}`, () => {
    const withHarness = async (fn: (h: TenantScopeHarness<Tx>) => Promise<void>) => {
      const h = await make();
      try {
        await fn(h);
      } finally {
        await h.close();
      }
    };

    it("[INV-db-client-14] rows of tenant A are invisible from tenant B", () =>
      withHarness(async (h) => {
        await h.runner.runInTenant("tenant-a", (tx) => h.insert(tx, "a-1"));
        await h.runner.runInTenant("tenant-b", (tx) => h.insert(tx, "b-1"));
        expect(await h.runner.runInTenant("tenant-a", (tx) => h.list(tx))).toEqual(["a-1"]);
        expect(await h.runner.runInTenant("tenant-b", (tx) => h.list(tx))).toEqual(["b-1"]);
        expect(await h.runner.runInTenant("tenant-c", (tx) => h.list(tx))).toEqual([]);
      }));

    it("[INV-db-client-14] an unscoped query is refused", () =>
      withHarness(async (h) => {
        await h.runner.runInTenant("tenant-a", (tx) => h.insert(tx, "a-1"));
        await expect(h.unscopedList()).rejects.toThrow();
      }));

    it("[INV-db-client-14] the runner never leaks a connection setting between calls, after success or failure, even interleaved", () =>
      withHarness(async (h) => {
        expect(await h.runner.runInTenant("tenant-a", (tx) => h.currentTenant(tx))).toBe("tenant-a");
        expect((await h.settingsOutside()).every((s) => s === null)).toBe(true);
        await expect(h.runner.runInTenant("tenant-a", async () => Promise.reject(new Error("boom")))).rejects.toThrow("boom");
        expect((await h.settingsOutside()).every((s) => s === null)).toBe(true);
        const seen = await Promise.all(
          ["t1", "t2", "t3", "t4", "t1", "t2"].map((t) => h.runner.runInTenant(t, async (tx) => [t, await h.currentTenant(tx)] as const)),
        );
        for (const [want, got] of seen) expect(got).toBe(want);
        expect(await h.runner.runInTenant("tenant-b", (tx) => h.currentTenant(tx))).toBe("tenant-b");
        expect((await h.settingsOutside()).every((s) => s === null)).toBe(true);
      }));

    it("a failed run rolls back its writes, and a malformed tenant id is refused before any query", () =>
      withHarness(async (h) => {
        await expect(
          h.runner.runInTenant("tenant-a", async (tx) => {
            await h.insert(tx, "lost");
            throw new Error("abort");
          }),
        ).rejects.toThrow("abort");
        expect(await h.runner.runInTenant("tenant-a", (tx) => h.list(tx))).toEqual([]);
        for (const bad of ["", " ", "a b", "x".repeat(129), "t'; --"]) await expect(h.runner.runInTenant(bad, (tx) => h.list(tx))).rejects.toThrow();
      }));
  });
}
