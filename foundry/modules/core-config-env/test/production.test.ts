import { afterEach, describe, expect, it } from "vitest";
import { assertNoLeak, clearSecrets } from "../../core-observability/src/index";
import { appEnvOf, assertBoot, assertNotProduction, base64Key, bootProblems, composeEnv, defineEnv, EnvError, envSpec, isProduction, secret, str, type BootHook } from "../src/index";
import { ephemeralNames } from "../src/secrets";
import { freshSecret, newProcess, productionEnv, rawLogger } from "./helpers";

const appSpec = {
  SESSION_SECRET: secret({ required: "production", ephemeralOk: true, doc: "Signs session cookies." }),
  WEBHOOK_SECRET: secret({ required: "production", minLength: 32, doc: "Verifies inbound webhooks." }),
} as const;
const specs = [envSpec, appSpec] as const;
const REQUIRED_IN_PRODUCTION = ["APP_URL", "DATABASE_URL", "SESSION_SECRET", "WEBHOOK_SECRET"] as const;
const SECRETS = ["SESSION_SECRET", "WEBHOOK_SECRET"] as const;

afterEach(() => {
  newProcess();
  clearSecrets();
});

function refusal(env: Record<string, string>, hooks: readonly BootHook[] = []): EnvError | null {
  try {
    assertBoot(composeEnv(specs, env), env, hooks);
    return null;
  } catch (e) {
    if (e instanceof EnvError) return e;
    throw e;
  }
}

describe("production boot refusal", () => {
  it("boots when everything production needs is set", () => {
    expect(refusal(productionEnv())).toBeNull();
  });

  it("[INV-core-config-env-7] each required variable removed in turn yields exactly one problem, naming it", () => {
    for (const name of REQUIRED_IN_PRODUCTION) {
      const env = productionEnv();
      delete env[name];
      const r = composeEnv(specs, env);
      expect(r.envProblems, `without ${name}`).toHaveLength(1);
      expect(r.problems, `without ${name}`).toHaveLength(1);
      expect(r.envProblems[0]).toMatch(new RegExp(`^${name} is unset and is required in production$`));
    }
  });

  it("[INV-core-config-env-1] each required secret missing, placeholder, short or a committed value refuses boot and names the variable, never the value", () => {
    const placeholder = ["CHANGE", "ME", "SESSION"].join("_");
    for (const name of SECRETS) {
      const cases: [string, string | undefined, RegExp][] = [
        ["missing", undefined, /is unset and is required in production/],
        ["placeholder", placeholder, /placeholder/],
        ["short", freshSecret(31), /is 31 characters, under the minimum of 32; refused in production/],
        ["committed", ["dev", "secret"].join("-"), /committed development value/],
        ["app denylist", "x" + freshSecret(40), /committed development value/],
        ["long app denylist", freshSecret(600), /committed development value; refused in production$/],
      ];
      for (const [label, value, why] of cases) {
        const env = productionEnv();
        if (value === undefined) delete env[name];
        else env[name] = value;
        const denylist = label.endsWith("app denylist") && value !== undefined ? [value] : [];
        const r = composeEnv(specs, env, { denylist });
        const e = refusal(env);
        if (!label.endsWith("app denylist")) expect(e, `${name} ${label}`).toBeInstanceOf(EnvError);
        expect(r.envProblems, `${name} ${label}`).toHaveLength(1);
        expect(r.envProblems[0]).toMatch(new RegExp(`^${name} `));
        expect(r.envProblems[0]).toMatch(why);
        expect(r.env[name]).toBeUndefined();
        if (value !== undefined && value.length >= 4) {
          assertNoLeak(r.problems, [value]);
          assertNoLeak(e?.message ?? "", [value]);
        }
      }
    }
  });

  it("[INV-core-config-env-1] a base64 key on the app's denylist refuses boot, whatever its byte length", () => {
    const keySpec = { ROOT_KEY: base64Key({ required: "production", bytes: 32, doc: "Root key." }) } as const;
    const key = btoa(String.fromCharCode(...globalThis.crypto.getRandomValues(new Uint8Array(32))));
    for (const appEnv of ["production", "staging"]) {
      const r = composeEnv([keySpec], { APP_ENV: appEnv, ROOT_KEY: key }, { denylist: ["other", key] });
      expect(r.envProblems).toEqual([`ROOT_KEY holds a committed development value; refused in ${appEnv}`]);
      expect(r.env.ROOT_KEY).toBeUndefined();
      assertNoLeak(r.problems, [key]);
    }
    expect(composeEnv([keySpec], { APP_ENV: "production", ROOT_KEY: key }).envProblems).toEqual([]);
    const dev = composeEnv([keySpec], { APP_ENV: "development", ROOT_KEY: key }, { denylist: [key] });
    expect([dev.env.ROOT_KEY, dev.problems.map((p) => p.severity)]).toEqual([key, ["warning"]]);
  });

  it("[INV-core-config-env-1] the denylist folds case and surrounding spaces, and a key is matched by its bytes in any spelling", () => {
    const retired = "Retired-" + freshSecret(40);
    const folded = composeEnv(specs, { ...productionEnv(), WEBHOOK_SECRET: retired.toUpperCase() }, { denylist: [`  ${retired.toLowerCase()}\t`] });
    expect(folded.envProblems).toEqual(["WEBHOOK_SECRET holds a committed development value; refused in production"]);
    expect(composeEnv(specs, { ...productionEnv(), WEBHOOK_SECRET: ["Dev", "SECRET"].join("_") }).envProblems).toEqual([
      "WEBHOOK_SECRET holds a committed development value; refused in production",
    ]);
    const keySpec = { ROOT_KEY: base64Key({ required: "production", bytes: 32, doc: "Root key." }) } as const;
    const key = btoa(String.fromCharCode(...globalThis.crypto.getRandomValues(new Uint8Array(32))));
    const urlSafe = key.replace(/\+/g, "-").replace(/\//g, "_");
    for (const spelling of [urlSafe, urlSafe.replace(/=+$/, ""), key.replace(/=+$/, "")]) {
      const r = composeEnv([keySpec], { APP_ENV: "production", ROOT_KEY: spelling }, { denylist: [` ${key}\n`] });
      expect(r.envProblems).toEqual(["ROOT_KEY holds a committed development value; refused in production"]);
      assertNoLeak(r.problems, [spelling, key]);
    }
    const listedUnpadded = composeEnv([keySpec], { APP_ENV: "production", ROOT_KEY: key }, { denylist: [urlSafe.replace(/=+$/, "")] });
    expect(listedUnpadded.envProblems).toHaveLength(1);
  });

  it("[INV-core-config-env-1] a secret's length is counted in characters, not UTF-16 code units", () => {
    const astral = Array.from({ length: 20 }, (_, i) => String.fromCodePoint(0x1f300 + i)).join("");
    const r = composeEnv(specs, { ...productionEnv(), WEBHOOK_SECRET: astral });
    expect(r.envProblems).toEqual(["WEBHOOK_SECRET is 20 characters, under the minimum of 32; refused in production"]);
  });

  it("staging refuses exactly as production does", () => {
    const env = { ...productionEnv(), APP_ENV: "staging", WEBHOOK_SECRET: freshSecret(12) };
    expect(refusal(env)?.lines).toEqual(["WEBHOOK_SECRET is 12 characters, under the minimum of 32; refused in staging"]);
  });

  it("refuses the whole committed example file in production: every placeholder is named", () => {
    const example: Record<string, string> = { APP_ENV: "production" };
    for (const n of REQUIRED_IN_PRODUCTION) example[n] = `${["CHANGE", "ME"].join("_")}_${n}`;
    const e = refusal(example);
    expect(e?.lines.map((l) => l.split(" ")[0]).sort()).toEqual([...REQUIRED_IN_PRODUCTION].sort());
  });

  it("[INV-core-config-env-2] a secret never takes a default: no devDefault for a secret field, and no default at all in production", () => {
    const handWritten = { TOKEN_SECRET: { required: "production", secret: true, doc: "hand written", devDefault: "dev-value-from-a-literal" } } as const;
    expect(defineEnv(handWritten).read({ APP_ENV: "development" }).env.TOKEN_SECRET).toBeUndefined();
    expect(defineEnv(handWritten).read({ APP_ENV: "production" }).env.TOKEN_SECRET).toBeUndefined();
    const plain = { GREETING: str({ devDefault: "hello", doc: "A greeting." }) } as const;
    expect(defineEnv(plain).read({ APP_ENV: "development" }).env.GREETING).toBe("hello");
    expect(defineEnv(plain).read({ APP_ENV: "production" }).env.GREETING).toBeUndefined();
    expect(composeEnv(specs, { APP_ENV: "production" }).env.APP_URL).toBeUndefined();
    expect(composeEnv(specs, {}).env.APP_URL).toBe("http://localhost:3000");
  });

  it("[INV-core-config-env-9] without an environment source composeEnv fails closed in every environment", () => {
    const { logger, calls } = rawLogger();
    const r = composeEnv(specs, undefined, { logger });
    expect(r.envProblems).toHaveLength(1);
    expect(r.envProblems[0]).toMatch(/^no environment source was given/);
    expect(() => r.assert()).toThrow(EnvError);
    // Read strictly, never as a development deployment: no default, no ephemeral secret, nothing warned.
    expect([r.appEnv, r.env.APP_ENV, r.env.APP_URL, r.env.SESSION_SECRET, r.env.DATABASE_URL]).toEqual(["production", "production", undefined, undefined, undefined]);
    expect([ephemeralNames(), calls]).toEqual([[], []]);
    expect(composeEnv([envSpec], {}).envProblems).toEqual([]);
  });

  it("an unset secret outside production is ephemeral only where declared, and a warning, not a refusal", () => {
    const { logger } = rawLogger();
    const r = composeEnv(specs, { APP_ENV: "development" }, { logger });
    expect(r.envProblems).toEqual([]);
    expect(r.env.SESSION_SECRET).toMatch(/^[0-9a-f]{64}$/);
    expect(r.env.WEBHOOK_SECRET).toBeUndefined();
    expect(r.problems.map((p) => [p.key, p.severity])).toEqual([["SESSION_SECRET", "warning"]]);
  });
});

describe("APP_ENV decides, NODE_ENV never alone", () => {
  it("[INV-core-config-env-3] an unreadable APP_ENV is production; NODE_ENV alone neither makes nor unmakes production", () => {
    expect(appEnvOf({ APP_ENV: "prod" })).toBe("production");
    expect(composeEnv([envSpec], { APP_ENV: "prod" }).envProblems[0]).toBe("APP_ENV is not one of development, test, staging, production; treated as production");
    expect(composeEnv([envSpec], { APP_ENV: "prod" }).env.APP_ENV).toBe("production");
    expect(appEnvOf({})).toBe("development");
    expect(isProduction({ NODE_ENV: "production" })).toBe(false);
    expect(isProduction({ APP_ENV: "production", NODE_ENV: "development" })).toBe(true);
    expect(isProduction({ APP_ENV: "staging" })).toBe(true);
    const warned = composeEnv([envSpec], { NODE_ENV: "production" }).problems;
    expect(warned).toEqual([{ key: "APP_ENV", severity: "warning", message: "APP_ENV is unset while NODE_ENV is production; set APP_ENV explicitly (NODE_ENV alone decides nothing)" }]);
    for (const env of [{ APP_ENV: "production" }, { APP_ENV: "staging" }, { APP_ENV: "Production" }, { NODE_ENV: "production" }, { RAILWAY_ENVIRONMENT_NAME: "production" }]) {
      expect(() => assertNotProduction(env, "the sample seed"), JSON.stringify(env)).toThrow(EnvError);
    }
    expect(() => assertNotProduction({ APP_ENV: "development", NODE_ENV: "production" })).not.toThrow();
    expect(() => assertNotProduction({})).not.toThrow();
    expect(() => assertNotProduction({ APP_ENV: "test" })).not.toThrow();
  });

  it("[INV-core-config-env-12] a platform signal raises the environment to production and never lowers it", () => {
    expect(appEnvOf({ RAILWAY_ENVIRONMENT_NAME: "production" })).toBe("production");
    expect(appEnvOf({ APP_ENV: "development", RAILWAY_ENVIRONMENT_NAME: "production" })).toBe("production");
    expect(appEnvOf({ APP_ENV: "development", RAILWAY_ENVIRONMENT_NAME: "pr-12" })).toBe("development");
    expect(appEnvOf({ APP_ENV: "staging", RAILWAY_ENVIRONMENT_NAME: "staging" })).toBe("staging");
    const own = { platformSignals: [{ name: "HOST_DEPLOYMENT" }] };
    expect(appEnvOf({ HOST_DEPLOYMENT: "1" }, own)).toBe("production");
    expect(appEnvOf({ RAILWAY_ENVIRONMENT_NAME: "production" }, own)).toBe("development");
    expect(composeEnv([envSpec], { APP_ENV: "test", RAILWAY_ENVIRONMENT_NAME: "production" }).problems[0]?.message).toMatch(/^APP_ENV says test but the platform marks/);
  });
});

describe("the aggregate boot check", () => {
  const devFlagHook: BootHook = (env) => (isProduction(env) && env["DEV_FLAG_EXAMPLE"] === "1" ? ["DEV_FLAG_EXAMPLE"] : []);

  it("[INV-core-config-env-16] asks every installed module's hook; a hook that throws or returns no list refuses, and a non-name is never printed", () => {
    const env = { ...productionEnv(), DEV_FLAG_EXAMPLE: "1" };
    expect(refusal(env, [devFlagHook])?.lines).toEqual(["DEV_FLAG_EXAMPLE is refused by an installed module's boot check"]);
    expect(refusal({ ...env, APP_ENV: "development" }, [devFlagHook])).toBeNull();
    const boom: BootHook = () => {
      throw new Error("hook broke");
    };
    expect(refusal(productionEnv(), [boom])?.lines).toEqual(["a module's boot check failed or returned no list; refusing"]);
    const notAList = (() => "DEV_FLAG_EXAMPLE") as unknown as BootHook;
    expect(refusal(productionEnv(), [notAList])?.lines).toHaveLength(1);
    const value = freshSecret(40);
    const leaky: BootHook = () => [value, "lower_case", ""];
    const lines = bootProblems(composeEnv(specs, productionEnv()), productionEnv(), [leaky]);
    expect(lines).toEqual(Array(3).fill("[not a variable name] is refused by an installed module's boot check"));
    assertNoLeak(lines, [value]);
  });

  it("[INV-core-config-env-8] a hook judges the deployment the reading decided (platform signals included), and no source refuses", () => {
    const env: Record<string, string> = { ...productionEnv(), HOST_DEPLOYMENT: "1", DEV_FLAG_EXAMPLE: "1" };
    delete env["APP_ENV"];
    const reading = composeEnv(specs, env, { platformSignals: [{ name: "HOST_DEPLOYMENT" }] });
    expect([reading.appEnv, reading.envProblems]).toEqual(["production", []]);
    const flagged = ["DEV_FLAG_EXAMPLE is refused by an installed module's boot check"];
    expect(bootProblems(reading, env, [devFlagHook])).toEqual(flagged);
    const seen: unknown[] = [];
    bootProblems(reading, env, [(_e, deployment) => (seen.push(deployment), [])]);
    expect(seen).toEqual([{ appEnv: "production", strict: true }]);
    // A laxer reading never lowers what the source itself says.
    expect(bootProblems(composeEnv(specs, { APP_ENV: "development" }), { APP_ENV: "production", DEV_FLAG_EXAMPLE: "1" }, [devFlagHook])).toEqual(flagged);
    const dev = { APP_ENV: "development", DEV_FLAG_EXAMPLE: "1" };
    expect(bootProblems(composeEnv(specs, dev), dev, [devFlagHook])).toEqual([]);
    // No source: refused, as composeEnv refuses without one.
    const none = bootProblems(reading, undefined, [devFlagHook]);
    expect(none).toEqual([expect.stringMatching(/^no environment source was given to the boot check/)]);
    expect(() => assertBoot(reading, undefined, [])).toThrow(EnvError);
  });
});
