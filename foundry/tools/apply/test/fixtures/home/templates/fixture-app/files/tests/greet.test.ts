import { expect, test } from "vitest";
import { greet } from "../src/lib/greet";

test("greets", () => {
  expect(greet("app")).toBe("hello app");
});
