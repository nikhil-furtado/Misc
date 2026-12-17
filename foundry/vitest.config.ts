// Root Vitest configuration. One runner for every TypeScript module test (FRAMEWORK-SPEC 7.2).
//
// Gotchas this file exists to remove:
//   * tsconfig.base.json sets jsx "preserve" (Next needs it), so Vite must be told to compile JSX itself.
//   * Vite does not read the "@/*" paths of an app tsconfig unless resolve.tsconfigPaths is on.
//   * FOUNDRY_TEST_SHUFFLE=<integer> runs files and tests in a seeded random order to expose order dependence.
//   * The Vite and Vitest cache lives in the root node_modules/.cache, never in a module folder or the spike, so a
//     test run leaves the copy set clean (a cache folder inside a module is build output the copy-set scan refuses).
import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

const seed = process.env["FOUNDRY_TEST_SHUFFLE"];
const shuffle = seed !== undefined && /^\d+$/.test(seed);

export default defineConfig({
  cacheDir: fileURLToPath(new URL("./node_modules/.cache/vite", import.meta.url)),
  oxc: { jsx: { runtime: "automatic" } },
  resolve: { tsconfigPaths: true },
  test: {
    include: ["modules/*/test/**/*.test.{ts,tsx}", "tools/**/test/**/*.test.{ts,tsx}"],
    exclude: ["**/node_modules/**", "**/.next/**", "**/.verify/**", "**/test/fixtures/**"], // a fixture is input to a test, not a test
    environment: "node",
    sequence: shuffle ? { shuffle: { files: true, tests: true }, seed: Number(seed) } : {},
    restoreMocks: true,
    unstubEnvs: true,
    unstubGlobals: true,
    testTimeout: 20_000,
  },
});
