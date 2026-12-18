// The usage example runs offline on PGlite and shows what it claims.
import { expect, it } from "vitest";
import { runUsage } from "../examples/usage";

it("examples/usage.ts boots PGlite, writes and reads money and soft-deleted rows, and shows the production refusal", async () => {
  expect(await runUsage()).toEqual({ driver: "pglite", open: 1, total: 134_900, lint: 0, refused: ["DATABASE_URL"] });
});
