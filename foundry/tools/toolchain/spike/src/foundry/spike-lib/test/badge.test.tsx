import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { Badge } from "../src/index";

it("compiles JSX although tsconfig says jsx preserve", () => {
  expect(renderToStaticMarkup(<Badge part={1} whole={2} />)).toBe('<span data-testid="badge">50%</span>');
});
