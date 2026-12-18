// Root ESLint configuration: typed flat config (typescript-eslint, version pinned in pins.json).
// The gate for a module is tsc strict + these rules + the architecture tests; this file is the baseline of rules.
//
// Rules the brief requires:
//   * @typescript-eslint/no-floating-promises and no-misused-promises (a dropped promise hides a failed write)
//   * Math.random is restricted: tokens, ids and jitter come from node:crypto or a seeded generator, and a test
//     that needs randomness seeds it so a failure can be replayed
// Typed rules read the program in tools/toolchain/tsconfig.root.json; a TypeScript file outside that program is a
// lint error, not a silent skip.
import js from "@eslint/js";
import { defineConfig } from "eslint/config";
import tseslint from "typescript-eslint";
import { promiseRules, restrictedMathRandom } from "./tools/toolchain/eslint-rules.mjs";

const NODE_GLOBALS = Object.fromEntries(
  [
    "process", "console", "Buffer", "URL", "URLSearchParams", "TextEncoder", "TextDecoder", "AbortController",
    "AbortSignal", "setTimeout", "clearTimeout", "setInterval", "clearInterval", "setImmediate", "clearImmediate",
    "queueMicrotask", "structuredClone", "fetch", "Headers", "Request", "Response", "FormData", "Blob", "crypto",
    "performance", "globalThis", "__dirname", "__filename", "require", "module", "exports",
  ].map((name) => [name, "readonly"]),
);

export default defineConfig(
  {
    ignores: [
      "**/node_modules/**", "**/.next/**", "**/.verify/**", "**/dist/**", "**/coverage/**", "catalog/**",
      "**/next-env.d.ts", "**/.venv/**", "docs/**", "**/test/fixtures/**", "tools/workflows/**",
    ],
  },
  {
    files: ["**/*.{js,mjs,cjs}"],
    extends: [js.configs.recommended],
    languageOptions: { globals: NODE_GLOBALS },
    rules: { ...restrictedMathRandom },
  },
  {
    files: ["**/*.{ts,tsx,mts,cts}"],
    extends: [js.configs.recommended, tseslint.configs.recommendedTypeChecked],
    languageOptions: {
      parserOptions: { project: ["./tools/toolchain/tsconfig.root.json"], tsconfigRootDir: import.meta.dirname },
    },
    rules: {
      ...restrictedMathRandom,
      ...promiseRules,
      "@typescript-eslint/no-explicit-any": "error",
      "@typescript-eslint/no-unused-vars": ["error", { argsIgnorePattern: "^_", varsIgnorePattern: "^_" }],
    },
  },
  {
    // Tests and scanners match control characters on purpose (terminal-safety and secret-shape checks).
    files: ["tools/**/test/**/*.{js,mjs}"],
    rules: { "no-control-regex": "off" },
  },
  {
    // Library code does not write to the console: it logs through the observability module.
    files: ["modules/*/src/**/*.{ts,tsx}"],
    rules: { "no-console": "error" },
  },
);
