import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import Page from "@/app/page";

it("resolves the one alias an app has, @/foundry/<id>, through resolve.tsconfigPaths", () => {
  const html = renderToStaticMarkup(<Page />);
  expect(html).toContain("alpha and 1 more");
  expect(html).toContain(">25%<");
});
