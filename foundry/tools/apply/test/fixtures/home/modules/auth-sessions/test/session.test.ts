import { test } from "vitest";
const wrong: number = "travelling module tests stay out of the app inner loop";
test("travelling", () => { throw new Error(String(wrong)); });
