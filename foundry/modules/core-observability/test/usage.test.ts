import { describe, expect, it } from "vitest";
import { assertNoLeak } from "../src/index";
import { runUsage } from "../examples/usage";

describe("the usage example", () => {
  it("logs the failure by name and code, keeps the secret out of every line, the report and the scrubbed value", () => {
    const secret = ["gw", "plain", "text", "value"].join("-");
    const out = runUsage({ PAYMENT_API_SECRET: secret, LOG_LEVEL: "info" });
    expect(out.lines).toHaveLength(1);
    expect(JSON.parse(out.lines[0] as string)).toMatchObject({ level: "error", service: "orders", scope: "checkout", msg: "charge failed", err: { name: "Error", code: "E_GATEWAY" }, fields: { orderId: "ord-1", attempt: 2 } });
    expect(out.report).toMatch(/error x1 \[checkout\] charge failed \(Error E_GATEWAY\)$/);
    assertNoLeak([out.lines, out.report, out.scrubbed], [secret]);
    expect(runUsage({ PAYMENT_API_SECRET: secret, LOG_LEVEL: "debug" }).lines).toHaveLength(2);
  });
});
