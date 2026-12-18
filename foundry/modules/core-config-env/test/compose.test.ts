import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it } from "vitest";
import { clearSecrets, envSpec as observabilitySpec } from "../../core-observability/src/index";
import { APP_ENVS, composeEnv, COMMITTED_DEV_VALUES, DEFAULT_PLATFORM_SIGNALS, envSpec, str, type AppEnv, type EnvReading, type EnvSource, type EnvSpec, type EnvValues, type FieldSpec, type PlatformSignal, type EnvOptions, type EnvProblem } from "../src/index";
import { runUsage } from "../examples/usage";
import { newProcess } from "./helpers";

afterEach(() => {
  newProcess();
  clearSecrets();
});

type ManifestEnv = { name: string; required: boolean; secret: boolean; min_length?: number; dev_default: string | null; doc: string };

describe("composition", () => {
  it("keeps the generated env file's contract: composeEnv(envSpecs, source) gives env and envProblems", () => {
    const envSpecs = [envSpec, observabilitySpec] as const;
    const { env, envProblems } = composeEnv(envSpecs, { APP_ENV: "test", LOG_LEVEL: "warn" });
    const level: string | undefined = env.LOG_LEVEL;
    const appEnv: "development" | "test" | "staging" | "production" | undefined = env.APP_ENV;
    expect([level, appEnv, envProblems]).toEqual(["warn", "test", []]);
  });

  it("refuses a name declared twice with different specs, and accepts the same spec twice", () => {
    const a = { SHARED_NAME: str({ doc: "one" }) } as const;
    const b = { SHARED_NAME: str({ doc: "two", required: true }) } as const;
    expect(composeEnv([a, b], {}).envProblems).toEqual(["SHARED_NAME is declared by two modules with different specs"]);
    expect(composeEnv([a, { ...a }], {}).envProblems).toEqual([]);
  });

  it("[INV-core-config-env-13] every name in envSpec is declared in module.json env with the same level, secrecy and default", () => {
    const manifest = JSON.parse(readFileSync(new URL("../module.json", import.meta.url), "utf8")) as { env: ManifestEnv[] };
    const spec: EnvSpec = envSpec;
    expect(manifest.env.map((e) => e.name).sort()).toEqual(Object.keys(spec).sort());
    for (const e of manifest.env) {
      const f: FieldSpec | undefined = spec[e.name];
      expect(e.required, e.name).toBe(f?.required !== false);
      expect(e.secret, e.name).toBe(f?.secret);
      expect(e.dev_default, e.name).toBe(f?.devDefault ?? null);
      expect(e.min_length, e.name).toBe(f?.minLength);
    }
    expect(APP_ENVS).toEqual(envSpec.APP_ENV.values);
  });

  it("exposes its tables and types for an app's own checks", () => {
    const signals: readonly PlatformSignal[] = DEFAULT_PLATFORM_SIGNALS;
    expect(signals.length).toBeGreaterThan(0);
    expect(COMMITTED_DEV_VALUES.every((v) => v === v.toLowerCase())).toBe(true);
    const opts: EnvOptions = { denylist: [] };
    const source: EnvSource = { APP_ENV: "development" };
    const r: EnvReading<typeof envSpec> = composeEnv([envSpec], source, opts);
    const values: EnvValues<typeof envSpec> = r.env;
    const first: EnvProblem | undefined = r.problems[0];
    const mode: AppEnv = r.appEnv;
    expect([values.APP_ENV, first, mode]).toEqual(["development", undefined, "development"]);
    expect(Object.isFrozen(r.env)).toBe(true);
  });

  it("runs the usage example offline: development boots, production refuses by name", () => {
    const out = runUsage();
    expect(out.appEnv).toBe("development");
    expect(out.appUrl).toBe("http://localhost:3000");
    expect(out.refused.map((l) => l.split(" ")[0]).sort()).toEqual(["APP_URL", "DATABASE_URL", "SESSION_SECRET"]);
  });
});
