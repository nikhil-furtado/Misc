import { afterEach, describe, expect, it } from "vitest";
import { assertNoLeak, captureLogs, clearSecrets, createLogger, knownSecretLabels } from "../../core-observability/src/index";
import { base64Key, bool, composeEnv, defineEnv, enumOf, envSpec, int, isPlaceholder, postgresUrl, schemaField, secret, str, url } from "../src/index";
import { MAX_VALUE_LENGTH } from "../src/checks";
import { freshSecret, newProcess, plainWords } from "./helpers";

afterEach(() => {
  newProcess();
  clearSecrets();
});

const spec = {
  FEATURE_ON: bool({ devDefault: "true", doc: "A feature switch." }),
  POOL_MAX: int({ min: 1, max: 200, devDefault: "12", doc: "Pool size." }),
  DRIVER: enumOf(["local", "remote"], { devDefault: "local", doc: "Driver." }),
  CALLBACK_URL: url({ https: true, doc: "Callback." }),
  READ_URL: postgresUrl({ doc: "Read replica." }),
  ROOT_KEY: base64Key({ bytes: 32, doc: "Root key." }),
  LABEL: str({ doc: "A label." }),
} as const;
const read = (source: Record<string, string | undefined>) => defineEnv(spec).read({ APP_ENV: "development", ...source });

describe("reading never throws; problems are collected", () => {
  it("reads an empty environment, and anything that is not a record of strings, without throwing", () => {
    expect(() => defineEnv(spec).read({})).not.toThrow();
    expect(() => composeEnv([envSpec, spec], { POOL_MAX: 5 as unknown as string, LABEL: null as unknown as string })).not.toThrow();
    expect(read({}).env).toEqual({ FEATURE_ON: true, POOL_MAX: 12, DRIVER: "local", CALLBACK_URL: undefined, READ_URL: undefined, ROOT_KEY: undefined, LABEL: undefined });
    expect(read({}).problems).toEqual([]);
  });

  it("accepts the shell spellings of a boolean, any case, and names anything else", () => {
    for (const t of ["true", "1", "yes", "on", "TRUE", "On"]) expect(read({ FEATURE_ON: t }).env.FEATURE_ON, t).toBe(true);
    for (const f of ["false", "0", "no", "off", "No", "OFF"]) expect(read({ FEATURE_ON: f }).env.FEATURE_ON, f).toBe(false);
    for (const bad of ["maybe", "enabled", "2", "y"]) {
      const r = read({ FEATURE_ON: bad });
      expect(r.envProblems, bad).toEqual(["FEATURE_ON is not a boolean (true|1|yes|on|false|0|no|off)"]);
      expect(r.env.FEATURE_ON).toBe(true);
    }
  });

  it("bounds integers, matches enums exactly and normalises URLs", () => {
    expect(read({ POOL_MAX: "40" }).env.POOL_MAX).toBe(40);
    expect(read({ POOL_MAX: "0" }).envProblems).toEqual(["POOL_MAX is outside 1..200"]);
    expect(read({ POOL_MAX: "1e3" }).envProblems).toEqual(["POOL_MAX is not an integer"]);
    expect(read({ DRIVER: "Remote" }).envProblems).toEqual(["DRIVER is not one of local, remote"]);
    expect(read({ CALLBACK_URL: "https://hooks.example.test/in///" }).env.CALLBACK_URL).toBe("https://hooks.example.test/in");
    expect(read({ CALLBACK_URL: "http://hooks.example.test" }).envProblems).toEqual(["CALLBACK_URL must be https"]);
    for (const bad of ["https://u:p@hooks.example.test", "https://hooks.example.test/?k=v", "https://hooks.example.test/#x", "ftp://hooks.example.test", "not a url"]) {
      expect(read({ CALLBACK_URL: bad }).envProblems, bad).toHaveLength(1);
    }
    expect(defineEnv(envSpec).read({ APP_URL: "http://localhost:4000/" }).env.APP_URL).toBe("http://localhost:4000");
    expect(defineEnv(envSpec).read({ APP_ENV: "production", APP_URL: "http://app.example.test" }).envProblems).toContain("APP_URL must be https in production");
  });

  it("checks postgres URLs and base64 key lengths without printing them", () => {
    const pass = freshSecret(20);
    expect(read({ READ_URL: `postgresql://ro:${pass}@db.example.test/app` }).problems).toEqual([]);
    const wrong = read({ READ_URL: `mysql://ro:${pass}@db.example.test/app` });
    expect(wrong.envProblems).toEqual(["READ_URL does not start with postgres:// or postgresql://"]);
    assertNoLeak(wrong.problems, [pass]);
    const tiny = composeEnv([envSpec], { APP_ENV: "production", APP_URL: "https://app.example.test", DATABASE_URL: "postgres://d/x" });
    expect(tiny.envProblems).toEqual(["DATABASE_URL is 14 characters, under the minimum of 16; refused in production"]);
    const bytes = (n: number) => btoa(String.fromCharCode(...globalThis.crypto.getRandomValues(new Uint8Array(n))));
    const key = bytes(32);
    expect(read({ ROOT_KEY: key }).env.ROOT_KEY).toBe(key);
    expect(read({ ROOT_KEY: key.replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "") }).problems).toEqual([]);
    const short = bytes(16);
    const r = read({ ROOT_KEY: short });
    expect(r.envProblems).toEqual(["ROOT_KEY decodes to 16 bytes, expected 32"]);
    assertNoLeak(r.problems, [short]);
    expect(read({ ROOT_KEY: "!!!!" }).envProblems).toEqual(["ROOT_KEY is not base64"]);
    // Padding only up to a multiple of four, one alphabet, no dangling character: anything else is not base64.
    const body = key.replace(/=+$/, "");
    for (const ill of [body + "==", body.slice(0, -1) + "=", body + "===", "A" + key, "-" + body.slice(1, -1) + "+", body + "AA"]) {
      expect(read({ ROOT_KEY: ill }).envProblems, `${ill.length} characters`).toEqual(["ROOT_KEY is not base64"]);
    }
  });

  it("treats a blank value as unset, and a placeholder as unset with a warning", () => {
    expect(read({ LABEL: "   ", CALLBACK_URL: "" }).problems).toEqual([]);
    const r = read({ LABEL: ["change", "me"].join("_") });
    expect(r.env.LABEL).toBeUndefined();
    expect(r.problems).toEqual([{ key: "LABEL", severity: "warning", message: "LABEL holds a placeholder, which counts as unset; treated as unset" }]);
    for (const p of ["CHANGE_ME_SESSION", "replace-me", "your_api_key", "<secret>", "${SECRET}", "xxxx", ["TO", "DO"].join(""), "undefined", "[YOUR-PASSWORD]", " <secret> "]) expect(isPlaceholder(p), p).toBe(true);
    for (const v of ["changes", "my-app", "production", freshSecret(32), "none", "pool[2]", "a<b>", "app-${x}"]) expect(isPlaceholder(v), v).toBe(false);
  });

  it("[INV-core-config-env-4] no problem message and no log line ever contains a value, secret or not", () => {
    const values = { LABEL: "label-" + freshSecret(12), CALLBACK_URL: "http://cb-" + freshSecret(12) + ".example.test", ROOT_KEY: "k" + freshSecret(30) + "!", POOL_MAX: "9" + freshSecret(12).replace(/\D/g, "7"), DRIVER: "drv-" + freshSecret(12), FEATURE_ON: "flag-" + freshSecret(12) };
    const cap = captureLogs();
    try {
      for (const appEnv of ["development", "production"]) {
        const r = composeEnv([envSpec, spec], { APP_ENV: appEnv, ...values, APP_URL: "ftp://" + values.LABEL, DATABASE_URL: "mysql://" + values.DRIVER });
        expect(r.problems.length).toBeGreaterThanOrEqual(6);
        assertNoLeak(r.problems, Object.values(values));
        assertNoLeak(r.envProblems, Object.values(values));
      }
    } finally {
      cap.restore();
    }
    assertNoLeak(cap.lines(), Object.values(values));
  });

  it("[INV-core-config-env-11] every secret read is loaded into the log redaction registry, so a later log line cannot carry it", () => {
    // Plain words, so no shape detector would catch it: only the learned registry can.
    const words = ["amber", "harbor", "lantern", "meadow", "quiet", "river", "silver", "willow"];
    const value = Array.from(globalThis.crypto.getRandomValues(new Uint8Array(7)), (b) => words[b % words.length]).join(" ") + " and more plain words";
    defineEnv({ API_SECRET: secret({ doc: "An API secret." }) }).read({ API_SECRET: value });
    const cap = captureLogs();
    try {
      createLogger({ service: "test" }).info(`calling upstream with ${value}`);
    } finally {
      cap.restore();
    }
    expect(cap.lines()).toHaveLength(1);
    assertNoLeak(cap.lines(), [value]);
  });

  it("[INV-core-config-env-11] a postgres URL's password alone, and a secret that fails its parser, are learned too", () => {
    const pw = plainWords(30);
    const notKey = plainWords(44);
    const r = read({ READ_URL: ["postgres://app", encodeURIComponent(pw)].join(":") + "@db.example.test/app", ROOT_KEY: notKey });
    expect(r.envProblems).toEqual(["ROOT_KEY is not base64"]);
    const cap = captureLogs();
    try {
      createLogger({ service: "test" }).info(`password ${pw} and key ${notKey}`);
    } finally {
      cap.restore();
    }
    assertNoLeak(cap.lines(), [pw, notKey]);
  });

  it("[INV-core-config-env-11] a secret the redaction registry cannot learn (over its 4,096 characters) is refused, never read", () => {
    const specOf = { API_SECRET: secret({ doc: "An API secret." }) } as const;
    const value = plainWords(4_097);
    for (const appEnv of ["production", "staging"]) {
      const r = defineEnv(specOf).read({ APP_ENV: appEnv, API_SECRET: value });
      expect(r.envProblems).toHaveLength(1);
      expect(r.envProblems[0]).toMatch(new RegExp(`^API_SECRET cannot be added to the log redaction registry .*; refused in ${appEnv}$`));
      expect(r.env.API_SECRET).toBeUndefined();
      assertNoLeak(r.problems, [value]);
    }
    const dev = defineEnv(specOf).read({ APP_ENV: "development", API_SECRET: value });
    expect([dev.envProblems, dev.env.API_SECRET, dev.problems.map((p) => p.severity)]).toEqual([[], undefined, ["warning"]]);
    expect(knownSecretLabels()).toEqual([]);
    const fits = plainWords(4_096);
    expect(defineEnv(specOf).read({ APP_ENV: "production", API_SECRET: fits }).env.API_SECRET).toBe(fits);
    expect(knownSecretLabels()).toEqual([{ label: "API_SECRET", length: 4_096 }]);
  });

  it("[INV-core-config-env-10] a value longer than the cap is refused before any parser sees it", () => {
    const huge = "postgres://" + "a".repeat(MAX_VALUE_LENGTH);
    const r = defineEnv(envSpec).read({ APP_ENV: "production", DATABASE_URL: huge, APP_URL: "https://app.example.test" });
    expect(r.envProblems).toEqual([`DATABASE_URL is longer than ${MAX_VALUE_LENGTH} characters and is required in production`]);
    expect(r.env.DATABASE_URL).toBeUndefined();
  });

  it("accepts a zod-like schema without depending on zod, and never repeats its message", () => {
    const portish = { safeParse: (v: unknown) => (typeof v === "string" && /^\d{2,5}$/.test(v) ? { success: true as const, data: Number(v) } : { success: false as const }) };
    const throwing = { safeParse: (): never => { throw new Error("schema exploded"); } };
    const s = { PORT: schemaField(portish, { doc: "Port." }), ODD: schemaField(throwing, { doc: "Odd." }) } as const;
    const ok: number | undefined = defineEnv(s).read({ PORT: "8080" }).env.PORT;
    expect(ok).toBe(8080);
    expect(defineEnv(s).read({ PORT: "eighty", ODD: "x" }).envProblems).toEqual(["PORT does not pass its schema", "ODD does not pass its schema"]);
  });

  it("reports optional integrations by name and never by value", () => {
    const pay = { PAY_KEY_ID: str({ doc: "Key id." }), PAY_KEY_SECRET: secret({ doc: "Key secret." }) } as const;
    const opts = { integrations: { payments: ["PAY_KEY_ID", "PAY_KEY_SECRET"], mail: ["MAIL_TOKEN"] } };
    const off = composeEnv([envSpec, pay], { PAY_KEY_ID: "id-1" }, opts);
    expect(off.has("payments")).toBe(false);
    expect(off.status()).toEqual([{ integration: "payments", configured: false, missing: ["PAY_KEY_SECRET"] }, { integration: "mail", configured: false, missing: ["MAIL_TOKEN"] }]);
    const value = freshSecret(40);
    const on = composeEnv([envSpec, pay], { PAY_KEY_ID: "id-1", PAY_KEY_SECRET: value, MAIL_TOKEN: "t" }, opts);
    expect(on.has("payments")).toBe(true);
    expect(on.has("mail")).toBe(true);
    expect(on.has("unknown")).toBe(false);
    // An undeclared name is judged as a declared one: a placeholder or an over-cap value is not configured.
    for (const token of [["CHANGE", "ME"].join("_"), "t".repeat(MAX_VALUE_LENGTH + 1)]) {
      expect(composeEnv([envSpec, pay], { PAY_KEY_ID: "id-1", PAY_KEY_SECRET: value, MAIL_TOKEN: token }, opts).has("mail")).toBe(false);
    }
    assertNoLeak(on.status(), [value]);
  });
});
