import { Linter, type Rule } from "eslint";
import { describe, expect, it } from "vitest";
import { noRawToLocale } from "../src/index";

function lint(code: string, options: { intl?: boolean } = {}): string[] {
  const linter = new Linter({ configType: "flat" });
  const rule = noRawToLocale as unknown as Rule.RuleModule;
  const messages = linter.verify(code, [
    {
      languageOptions: { ecmaVersion: 2024, sourceType: "module" },
      plugins: { money: { rules: { "no-raw-tolocale": rule } } },
      rules: { "money/no-raw-tolocale": ["error", options] },
    },
  ]);
  return messages.map((m) => (m.ruleId === "money/no-raw-tolocale" ? `${m.line}:${m.messageId ?? ""}:${m.message.split(" ")[1] ?? ""}` : `other:${m.message}`));
}

describe("the no-raw-tolocale lint rule", () => {
  it("[INV-core-money-15] a raw toLocale call is reported, and with intl on so is a hand-built Intl formatter", () => {
    const code = [
      "const a = total.toLocaleString('en-IN');",
      "const b = when.toLocaleDateString();",
      "const c = when?.toLocaleTimeString();",
      "const d = total['toLocaleString']();",
      "const e = new Intl.NumberFormat('en-IN').format(5);",
      "const f = Intl.DateTimeFormat('en-IN');",
      "const g = fmt.money(5);",
      "const h = total.toString();",
      "const i = other.NumberFormat();",
    ].join("\n");
    const raw = ["1:toLocale:toLocaleString()", "2:toLocale:toLocaleDateString()", "3:toLocale:toLocaleTimeString()", "4:toLocale:toLocaleString()"];
    expect(lint(code)).toEqual(raw);
    expect(lint(code, { intl: true })).toEqual([...raw, "5:intl:Intl.NumberFormat", "6:intl:Intl.DateTimeFormat"]);
    expect(lint("const ok = createFormatter().number(5);", { intl: true })).toEqual([]);
  });

  it("refuses an unknown option, as its schema says", () => {
    expect(() => lint("x.toLocaleString();", { nope: true } as { intl?: boolean })).toThrow();
  });
});
