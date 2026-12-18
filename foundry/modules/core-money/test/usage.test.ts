import { describe, expect, it } from "vitest";
import * as usage from "../examples/usage";

describe("examples/usage.ts", () => {
  it("runs offline and shows the documented answers", () => {
    expect(usage).toMatchObject({
      rateId: "svc-2017",
      taxable: "\u20B91,694.07",
      igst: "\u20B9304.93",
      total: "Rs. 1,999.00",
      words: "Rupees One Thousand Nine Hundred Ninety Nine Only",
      headline: "\u20B91 Cr",
      split: ["\u20B933.34", "\u20B933.33", "\u20B933.33"],
      mixed: "\u20B93,998.00 \u00B7 $5.00",
    });
  });
});
