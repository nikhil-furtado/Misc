// @vitest-environment jsdom
// The server renders money and dates, the browser hydrates the same markup: the text must be byte-identical even when
// the browser sits in another zone and its Intl number formatting differs (here: sabotaged outright).
import { act, createElement as h, type ReactElement } from "react";
import { hydrateRoot } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createFormatter, money } from "../src/index";
import { seeded } from "./helpers";

const next = seeded(42);
const VALUES = Array.from({ length: 50 }, (_, i) => BigInt(Math.floor(next() * 10 ** (2 + (i % 12)))) * (i % 7 === 0 ? -1n : 1n));
const INSTANTS = VALUES.map((_, i) => Date.UTC(2026, i % 12, 1 + (i % 28), i % 24, (i * 7) % 60));

function Table({ locale }: { locale: string }): ReactElement {
  const f = createFormatter({ locale, timeZone: "Asia/Kolkata" });
  return h(
    "table",
    null,
    h(
      "tbody",
      null,
      VALUES.map((v, i) =>
        h("tr", { key: i }, [
          h("td", { key: "m" }, f.money(v)),
          h("td", { key: "c" }, f.moneyCompact(v)),
          h("td", { key: "w" }, f.moneyWords(money(v, "INR"))),
          h("td", { key: "d" }, f.dateTime(INSTANTS[i] ?? 0)),
          h("td", { key: "n" }, f.number(Number(v) / 7)),
        ]),
      ),
    ),
  );
}

/** A control that reads the browser's own clock: it must mismatch, or the check below could not see a mismatch. */
function LocalClock(): ReactElement {
  return h("p", null, String(new Date(Date.UTC(2026, 0, 1, 12)).getHours()));
}

function hydrate(element: ReactElement, html: string): { errors: unknown[]; html: string } {
  const container = document.createElement("div");
  container.innerHTML = html;
  document.body.appendChild(container);
  const errors: unknown[] = [];
  const consoleError = vi.spyOn(console, "error").mockImplementation(() => undefined);
  act(() => {
    hydrateRoot(container, element, { onRecoverableError: (e) => errors.push(e) });
  });
  consoleError.mockRestore();
  const out = container.innerHTML;
  container.remove();
  return { errors, html: out };
}

afterEach(() => {
  document.body.innerHTML = "";
});

describe("server and browser print the same bytes", () => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

  it("[INV-core-money-4] fifty amounts and dates rendered on the server hydrate without a mismatch in another zone with broken Intl number formatting", () => {
    for (const locale of ["en-IN", "en-US"]) {
      vi.stubEnv("TZ", "UTC");
      const serverHtml = renderToString(h(Table, { locale }));
      expect(serverHtml).toContain(locale === "en-IN" ? "\u20B9" : "1,");
      vi.stubEnv("TZ", "America/New_York");
      const broken = () => {
        throw new Error("Intl number formatting is not available here");
      };
      vi.spyOn(Number.prototype, "toLocaleString").mockImplementation(broken);
      vi.spyOn(BigInt.prototype, "toLocaleString").mockImplementation(broken);
      vi.stubGlobal("Intl", Object.create(Intl, { NumberFormat: { value: broken }, PluralRules: { value: broken } }));
      const { errors, html } = hydrate(h(Table, { locale }), serverHtml);
      expect(errors, locale).toEqual([]);
      expect(html).toBe(serverHtml);
      vi.unstubAllGlobals();
      vi.restoreAllMocks();
    }
  });

  it("the check sees a mismatch when a component reads the browser's local clock", () => {
    vi.stubEnv("TZ", "UTC");
    const serverHtml = renderToString(h(LocalClock));
    vi.stubEnv("TZ", "Asia/Kolkata");
    const { errors } = hydrate(h(LocalClock), serverHtml);
    expect(errors.length).toBeGreaterThan(0);
  });
});
