// The base Vitest configuration of the test world: node environment, the setup file (network guard, temporary
// folder cleanup), FOUNDRY_TEST_SHUFFLE=<integer> for a seeded shuffled order, and an optional coverage floor.
import { fileURLToPath } from "node:url";
import { processEnv } from "./env";
import type { EnvSource } from "../../core-config-env/src/index";

/** The absolute path of the setup file, for a config that builds its own `setupFiles`. */
export const SETUP_FILE = fileURLToPath(new URL("./setup.ts", import.meta.url));

export interface VitestBaseOptions {
  readonly include?: readonly string[];
  /** Turn on v8 coverage with an 80 percent line floor over these globs. */
  readonly coverage?: readonly string[];
  readonly env?: EnvSource;
}

/** `{ test: {...} }`: spread it into defineConfig (`defineConfig({ ...vitestBase() })`), never nest it under `test`. */
export function vitestBase(opts: VitestBaseOptions = {}) {
  const seed = (opts.env ?? processEnv())["FOUNDRY_TEST_SHUFFLE"];
  const shuffle = seed !== undefined && /^\d+$/.test(seed);
  return {
    test: {
      environment: "node" as const,
      include: [...(opts.include ?? ["**/*.test.ts", "**/*.test.tsx"])],
      exclude: ["**/node_modules/**", "**/.next/**", "**/fixtures/**", "**/.foundry/**", "src/foundry/**/test/**"], // module tests run in Foundry
      setupFiles: [SETUP_FILE],
      testTimeout: 20_000,
      hookTimeout: 60_000, // PGlite takes about a second to start, a migrated Postgres schema a little more
      unstubEnvs: true,
      unstubGlobals: true,
      restoreMocks: true,
      sequence: shuffle ? { shuffle: { files: true, tests: true }, seed: Number(seed) } : {},
      ...(opts.coverage ? { coverage: { enabled: true, provider: "v8" as const, include: [...opts.coverage], thresholds: { lines: 80 } } } : {}),
    },
  };
}
