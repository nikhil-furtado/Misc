import { afterEach, describe, expect, it } from "vitest";
import { assertNoLeak, clearSecrets } from "../../core-observability/src/index";
import { appEnvOf, assertBoot, assertNotProduction, base64Key, bootProblems, composeEnv, defineEnv, EnvError, envSpec, isProduction, secret, str, type BootHook } from "../src/index";
import { ephemeralNames } from "../src/secrets";
import { freshSecret, newProcess, pgUrl, productionEnv, rawLogger } from "./helpers";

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
        ["bracketed placeholder", ["[", "YOUR", "-SESSION-SECRET-", freshSecret(32).toUpperCase(), "]"].join(""), /holds a placeholder, which counts as unset and is required in production/],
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
    // This module's own required secret: the password inside DATABASE_URL is judged too.
    const url = pgUrl("app", placeholder);
    const db = composeEnv(specs, { ...productionEnv(), DATABASE_URL: url });
    expect(db.envProblems).toEqual(["DATABASE_URL has a placeholder, a committed development value or its user name as its password; refused in production"]);
    expect(db.env.DATABASE_URL).toBeUndefined();
    assertNoLeak(db.problems, [url, placeholder]);
  });

  it("[INV-core-config-env-17] a postgres URL whose password is a placeholder or committed value, or a user and host template, refuses by name", () => {
    const w = (...parts: string[]) => parts.join("");
    const retired = "x" + freshSecret(30);
    const weakPassword = "DATABASE_URL has a placeholder, a committed development value or its user name as its password";
    const raw = (user: string, password: string, rest = "@db.internal.test:5432/app") => [`postgres://${user}`, password].join(":") + rest;
    const cases: [string, string, string][] = [
      ["container default user and password", pgUrl(w("post", "gres"), w("post", "gres"), "localhost"), weakPassword],
      ["committed password, container default", pgUrl("app", w("post", "gres")), weakPassword],
      ["committed password, superuser word", pgUrl("app", w("ro", "ot")), weakPassword],
      ["committed password, short word", pgUrl("app", w("pa", "ss")), weakPassword],
      ["framework init example password", pgUrl("app", w("random", "pass", "word")), weakPassword],
      ["square-bracket template password", pgUrl(w("post", "gres"), w("[", "YOUR-", "PASS", "WORD", "]")), weakPassword],
      ["password equal to its user name, other case", pgUrl(w("ware", "house"), w("Ware", "House")), weakPassword],
      ["password equal to its user name, with spaces", pgUrl(w("ware", "house"), w(" ware", "house ")), weakPassword],
      ["committed password with surrounding spaces", pgUrl("app", w(" sec", "ret ")), weakPassword],
      ["password with a bad percent-escape", raw("app", w("CHANGE", "_ME%zz")), weakPassword],
      ["bracketed password with a bad percent-escape", raw("app", w("<pass", "%word>")), weakPassword],
      ["committed password as a query parameter", raw("app", "", w("@db.internal.test:5432/app?sslmode=require&pass", "word=", "sec", "ret")), weakPassword],
      ["short password", pgUrl("app", freshSecret(7)), "DATABASE_URL has a password under 8 characters"],
      ["percent-encoded template user", pgUrl(w("%75", "ser"), freshSecret(24), w("ho", "st")), "DATABASE_URL has a template's user and host (a placeholder)"],
      ["readme template", pgUrl(w("US", "ER"), w("PASS", "WORD"), w("HO", "ST")), weakPassword],
      ["user and password on localhost", pgUrl(w("us", "er"), w("pass", "word"), "localhost"), weakPassword],
      ["placeholder password", pgUrl("app", ["CHANGE", "ME"].join("_")), weakPassword],
      ["bracketed placeholder password", pgUrl("app", w("<", "pass", "word", ">")), weakPassword],
      ["committed password", pgUrl("app", w("sec", "ret")), weakPassword],
      ["committed password, other spelling", pgUrl("app", ["Dev", "Secret"].join("-")), weakPassword],
      ["password on the app's denylist", pgUrl("app", retired), weakPassword],
      ["template user and host", pgUrl(w("us", "er"), freshSecret(24), w("ho", "st")), "DATABASE_URL has a template's user and host (a placeholder)"],
    ];
    for (const [label, url, why] of cases) {
      for (const appEnv of ["production", "staging"]) {
        const r = composeEnv(specs, { ...productionEnv(), APP_ENV: appEnv, DATABASE_URL: url }, { denylist: [` ${retired.toUpperCase()} `] });
        expect(r.envProblems, `${label} in ${appEnv}`).toEqual([`${why}; refused in ${appEnv}`]);
        expect(r.env.DATABASE_URL, label).toBeUndefined();
        assertNoLeak(r.problems, [url, retired]);
      }
      const dev = composeEnv(specs, { APP_ENV: "development", DATABASE_URL: url }, { denylist: [retired] });
      expect([dev.env.DATABASE_URL, dev.problems.filter((p) => p.key === "DATABASE_URL")], label).toEqual([url, [{ key: "DATABASE_URL", severity: "warning", message: `${why}; allowed outside production only` }]]);
    }
    // A real password, or none (peer or certificate authentication), still boots.
    const boots = [pgUrl("app", freshSecret(24)), "postgres://app@db.internal.test:5432/app", pgUrl("user", freshSecret(24), "db.internal.test"), pgUrl("app_user", freshSecret(24), "dbhost"), pgUrl("user1", freshSecret(24), "host1")];
    for (const url of [...boots, pgUrl("app", freshSecret(8)), raw("app", "", `@db.internal.test:5432/app?password=${freshSecret(24)}`)]) {
      expect(composeEnv(specs, { ...productionEnv(), DATABASE_URL: url }).envProblems).toEqual([]);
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

  it("[INV-core-config-env-1] a base64 key whose bytes are all one value (all zeros included) is a placeholder and refuses boot", () => {
    const keySpec = { ROOT_KEY: base64Key({ required: "production", bytes: 32, doc: "Root key." }) } as const;
    for (const byte of [0, 0x41, 0xff]) {
      const filler = btoa(String.fromCharCode(...new Uint8Array(32).fill(byte)));
      for (const appEnv of ["production", "staging"]) {
        const r = composeEnv([keySpec], { APP_ENV: appEnv, ROOT_KEY: filler });
        expect(r.envProblems).toEqual([`ROOT_KEY decodes to one repeated byte, a placeholder; refused in ${appEnv}`]);
        expect(r.env.ROOT_KEY).toBeUndefined();
      }
      const dev = composeEnv([keySpec], { APP_ENV: "development", ROOT_KEY: filler });
      expect([dev.env.ROOT_KEY, dev.problems.map((p) => p.severity)]).toEqual([filler, ["warning"]]);
    }
    const two = new Uint8Array(32).fill(7);
    two[31] = 8;
    expect(composeEnv([keySpec], { APP_ENV: "production", ROOT_KEY: btoa(String.fromCharCode(...two)) }).envProblems).toEqual([]);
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
    // An upper-case value (a base32 token, an API key id) looks like a name: only a variable of the env handed over is printed.
    const upper = "K" + freshSecret(31).toUpperCase();
    const named = bootProblems(composeEnv(specs, env), env, [(e) => [upper, String(e["DEV_FLAG_EXAMPLE"]), "DEV_FLAG_EXAMPLE", "APP_ENV", "UNSET_NAME_EXAMPLE"]]);
    const marker = "[not a variable name] is refused by an installed module's boot check";
    expect(named).toEqual([marker, marker, "DEV_FLAG_EXAMPLE is refused by an installed module's boot check", "APP_ENV is refused by an installed module's boot check", marker]);
    assertNoLeak(named, [upper]);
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

  it("[INV-core-config-env-8] the decided deployment wins over the source's own APP_ENV, an absent one is production, and strict follows it", () => {
    const flagged = ["DEV_FLAG_EXAMPLE is refused by an installed module's boot check"];
    const own = { platformSignals: [{ name: "HOST_DEPLOYMENT" }] };
    // The source says development but a custom platform signal made the reading production: the hook must see production.
    const signalled = { ...productionEnv(), APP_ENV: "development", HOST_DEPLOYMENT: "1", DEV_FLAG_EXAMPLE: "1" };
    const reading = composeEnv(specs, signalled, own);
    expect(reading.appEnv).toBe("production");
    expect(bootProblems(reading, signalled, [devFlagHook])).toEqual(flagged);
    const seen: unknown[] = [];
    const watch: BootHook = (e, deployment) => (seen.push([e["APP_ENV"], deployment]), []);
    bootProblems(reading, signalled, [watch]);
    // A reading without appEnv (a JavaScript caller passing { envProblems } alone) is judged as production.
    const bare = { envProblems: [] } as unknown as Parameters<typeof bootProblems>[0];
    const dev = { APP_ENV: "development", DEV_FLAG_EXAMPLE: "1" };
    expect(bootProblems(bare, dev, [devFlagHook])).toEqual(flagged);
    bootProblems(bare, dev, [watch]);
    bootProblems(composeEnv(specs, { ...productionEnv(), APP_ENV: "staging" }), { APP_ENV: "staging" }, [watch]);
    bootProblems(composeEnv(specs, dev), dev, [watch]);
    bootProblems(composeEnv(specs, { APP_ENV: "test" }), { APP_ENV: "test" }, [watch]);
    expect(seen).toEqual([
      ["production", { appEnv: "production", strict: true }],
      ["production", { appEnv: "production", strict: true }],
      ["staging", { appEnv: "staging", strict: true }],
      ["development", { appEnv: "development", strict: false }],
      ["test", { appEnv: "test", strict: false }],
    ]);
    // A development reading never lowers a source the default platform signal marks as production; the hook judges
    // only the deployment it was handed (it does not re-read the platform variables itself).
    const byDeployment: BootHook = (e, deployment) => (deployment.strict && e["DEV_FLAG_EXAMPLE"] === "1" ? ["DEV_FLAG_EXAMPLE"] : []);
    expect(bootProblems(composeEnv(specs, dev), { ...dev, RAILWAY_ENVIRONMENT_NAME: "production" }, [byDeployment])).toEqual(flagged);
    expect(bootProblems(composeEnv(specs, dev), { ...dev, RAILWAY_ENVIRONMENT_NAME: "pr-7" }, [byDeployment])).toEqual([]);
  });
});
