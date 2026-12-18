// The tenant-scope contract against an in-memory fake runner: a two-connection pool whose rows carry a tenant.
import { describe, expect, it } from "vitest";
import { checkTenantId, TenantScopeError, type TenantRunner } from "../src/index";
import { runTenantScopeContract, type TenantScopeHarness } from "./tenant-scope-contract";

type Conn = { setting: string | null; busy: boolean };
type FakeTx = { conn: Conn; staged: { tenant: string; note: string }[] };

function fakeHarness(): TenantScopeHarness<FakeTx> {
  const rows: { tenant: string; note: string }[] = [];
  const pool: Conn[] = [{ setting: null, busy: false }, { setting: null, busy: false }];
  const waiters: (() => void)[] = [];
  const acquire = async (): Promise<Conn> => {
    for (;;) {
      const free = pool.find((c) => !c.busy);
      if (free) {
        free.busy = true;
        return free;
      }
      await new Promise<void>((r) => waiters.push(r));
    }
  };
  const release = (c: Conn) => {
    c.busy = false;
    waiters.shift()?.();
  };
  const runner: TenantRunner<FakeTx> = {
    async runInTenant(tenantId, fn) {
      const tenant = checkTenantId(tenantId);
      const conn = await acquire();
      const tx: FakeTx = { conn, staged: [] };
      try {
        conn.setting = tenant;
        await Promise.resolve();
        const out = await fn(tx);
        rows.push(...tx.staged);
        return out;
      } finally {
        conn.setting = null;
        release(conn);
      }
    },
  };
  const scoped = (tx: FakeTx): string => {
    if (tx.conn.setting === null) throw new TenantScopeError("no tenant on this connection");
    return tx.conn.setting;
  };
  return {
    runner,
    insert: async (tx, note) => void tx.staged.push({ tenant: scoped(tx), note }),
    list: async (tx) => {
      const t = scoped(tx);
      return [...rows, ...tx.staged].filter((r) => r.tenant === t).map((r) => r.note);
    },
    unscopedList: async () => {
      throw new TenantScopeError("a query outside runInTenant is refused");
    },
    currentTenant: async (tx) => tx.conn.setting,
    settingsOutside: async () => pool.map((c) => c.setting),
    close: async () => {},
  };
}

runTenantScopeContract("in-memory fake", async () => fakeHarness());

describe("checkTenantId", () => {
  it("accepts ordinary ids and refuses empty, spaced, quoted or over-long ones", () => {
    for (const ok of ["t1", "org_01HZX", "a.b:c-d", "x".repeat(128)]) expect(checkTenantId(ok)).toBe(ok);
    for (const bad of ["", " t", "a b", "x".repeat(129), "t'", 42, null]) expect(() => checkTenantId(bad)).toThrow(TenantScopeError);
    try {
      checkTenantId("");
    } catch (e) {
      expect((e as TenantScopeError).code).toBe("TENANT_SCOPE");
    }
  });
});
