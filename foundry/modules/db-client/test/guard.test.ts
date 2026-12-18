// The production guard: a production-like process never falls back to an embedded PGlite database.
import { afterEach, describe, expect, it } from "vitest";
import { DEFAULT_PLATFORM_SIGNALS, type BootHook } from "../../core-config-env/src/index";
import { assertProductionSafe, dbBootProblems, dbSettings, envSpec, isProductionLike } from "../src/index";
import { closeDb, createDb, getDb } from "../src/server";

// A URL-shaped value built at run time; the tests assert it never appears in an error.
const URL_VALUE = ["postgres", "://", "app_user", ":", "s3cret-", "value-xyz", "@db.internal.invalid:5432/app"].join("");
const PROD_LIKE = [{ APP_ENV: "production" }, { APP_ENV: "staging" }, { NODE_ENV: "production" }, { APP_ENV: "prodution" }, { RAILWAY_ENVIRONMENT_NAME: "production" }];

const messageOf = async (p: Promise<unknown>): Promise<string> =>
  p.then(
    () => "resolved",
    (e: unknown) => (e instanceof Error ? `${e.name}: ${e.message}` : String(e)),
  );

afterEach(async () => {
  await closeDb("guard");
});

describe("production guard", () => {
  it("[INV-db-client-1] createDb and getDb refuse to open PGlite in a production-like process and never fall back", async () => {
    for (const env of PROD_LIKE) {
      expect(isProductionLike(env)).toBe(true);
      for (const extra of [{}, { DATABASE_URL: "" }, { DATABASE_URL: "   " }, { DATABASE_URL: "CHANGE_ME_DATABASE_URL" }]) {
        const e = { ...env, ...extra };
        expect(await messageOf(createDb({ env: e }))).toMatch(/^EnvError: .*DATABASE_URL is required in production and staging/);
        expect(await messageOf(getDb({ env: e, key: "guard" }))).toMatch(/DATABASE_URL is required/);
        expect(await messageOf(createDb({ env: e, pgliteDir: "memory://" }))).toMatch(/DATABASE_URL is required/);
      }
      // A URL is set, but the caller forces the embedded driver: still refused.
      const forced = await messageOf(createDb({ env: { ...env, DATABASE_URL: URL_VALUE }, driver: "pglite", pgliteDir: "memory://" }));
      expect(forced).toMatch(/DATABASE_URL is required/);
      expect(forced).not.toContain("s3cret");
    }
    // The explicit demo opt-in is the one way through; a near miss is not.
    const demo = await createDb({ env: { APP_ENV: "production", ALLOW_PGLITE_IN_PROD: "true", PGLITE_DATA_DIR: "memory://" } });
    expect(demo.driver).toBe("pglite");
    await demo.close();
    for (const near of ["false", "0", "no"]) {
      expect(await messageOf(createDb({ env: { APP_ENV: "production", ALLOW_PGLITE_IN_PROD: near, PGLITE_DATA_DIR: "memory://" } }))).toMatch(/DATABASE_URL is required/);
    }
  });

  it("[INV-db-client-2] the boot check refuses production without DATABASE_URL and names the variable, never a value", () => {
    for (const env of PROD_LIKE) {
      expect(dbBootProblems(env)).toEqual(["DATABASE_URL"]);
      expect(() => assertProductionSafe(env)).toThrow(/DATABASE_URL is required in production and staging/);
      expect(dbBootProblems({ ...env, DATABASE_URL: "<your-database-url>" })).toEqual(["DATABASE_URL"]);
      expect(dbBootProblems({ ...env, DATABASE_URL: URL_VALUE })).toEqual([]);
      expect(() => assertProductionSafe({ ...env, DATABASE_URL: URL_VALUE })).not.toThrow();
      const bad = { ...env, DATABASE_URL: URL_VALUE, DATABASE_POOL_MAX: "lots-s3cret" };
      expect(dbBootProblems(bad)).toEqual(["DATABASE_POOL_MAX"]);
      let text = "";
      try {
        assertProductionSafe(bad);
      } catch (e) {
        text = String(e);
      }
      expect(text).toContain("DATABASE_POOL_MAX could not be read");
      expect(text).not.toContain("s3cret");
    }
    expect(dbBootProblems({ APP_ENV: "production", ALLOW_PGLITE_IN_PROD: "true" })).toEqual([]);
  });

  it("[INV-db-client-25] platform signals the app declares reach the database guard, and a BootHook's strict deployment is honoured", async () => {
    const signals = [...DEFAULT_PLATFORM_SIGNALS, { name: "VERCEL_ENV", equals: "production" }, { name: "FLY_APP_NAME" }];
    for (const env of [{ VERCEL_ENV: "production" }, { FLY_APP_NAME: "app" }, { APP_ENV: "development", VERCEL_ENV: "production" }]) {
      // Without the app's list only core-config-env's default signal counts.
      expect(isProductionLike(env)).toBe(false);
      expect(isProductionLike(env, { platformSignals: signals })).toBe(true);
      expect(dbBootProblems(env, { platformSignals: signals })).toEqual(["DATABASE_URL"]);
      expect(() => assertProductionSafe(env, { platformSignals: signals })).toThrow(/DATABASE_URL is required/);
      expect(await messageOf(createDb({ env, pgliteDir: "memory://", platformSignals: signals }))).toMatch(/DATABASE_URL is required/);
      expect(await messageOf(getDb({ env, pgliteDir: "memory://", platformSignals: signals, key: "guard" }))).toMatch(/DATABASE_URL is required/);
    }
    const hook: BootHook = dbBootProblems;
    expect(hook({ APP_ENV: "development" }, { appEnv: "production", strict: true })).toEqual(["DATABASE_URL"]);
    expect(hook({ APP_ENV: "development" }, { appEnv: "development", strict: false })).toEqual([]);
  });

  it("outside production an unset DATABASE_URL means the embedded database, by default on disk", async () => {
    for (const env of [{}, { APP_ENV: "development" }, { APP_ENV: "test" }]) {
      expect(isProductionLike(env)).toBe(false);
      expect(dbBootProblems(env)).toEqual([]);
      expect(() => assertProductionSafe(env)).not.toThrow();
    }
    const h = await createDb({ env: { APP_ENV: "test" }, pgliteDir: "memory://" });
    expect(h.driver).toBe("pglite");
    await h.close();
    expect(dbSettings({}).pgliteDir).toBe(".data/pglite");
  });

  it("settings are read through the env spec and a bad value is named, not echoed", async () => {
    const s = dbSettings({ APP_ENV: "test", DATABASE_URL: ` ${URL_VALUE} `, DATABASE_POOL_MAX: "7", DATABASE_SSL: "verify-full", DATABASE_STATEMENT_TIMEOUT_MS: "0", PGLITE_DATA_DIR: "memory://" });
    expect(s).toEqual({ url: URL_VALUE, poolMax: 7, ssl: "verify-full", statementTimeoutMs: 0, pgliteDir: "memory://", allowPgliteInProd: false, problems: [] });
    expect([...dbSettings({ DATABASE_POOL_MAX: "0", DATABASE_SSL: "allow" }).problems].sort()).toEqual(["DATABASE_POOL_MAX", "DATABASE_SSL"]);
    expect(Object.keys(envSpec).sort()).toEqual(["ALLOW_PGLITE_IN_PROD", "DATABASE_POOL_MAX", "DATABASE_SSL", "DATABASE_STATEMENT_TIMEOUT_MS", "PGLITE_DATA_DIR"]);
    const refused = await messageOf(createDb({ env: { APP_ENV: "test", DATABASE_POOL_MAX: "many" }, pgliteDir: "memory://" }));
    expect(refused).toMatch(/DATABASE_POOL_MAX could not be read/);
    expect(refused).not.toContain("many");
  });
});
