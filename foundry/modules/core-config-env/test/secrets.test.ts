import { afterEach, describe, expect, it } from "vitest";
import { assertNoLeak, clearSecrets, knownSecretLabels, rememberSecret } from "../../core-observability/src/index";
import { composeEnv, envSource, ephemeralNames, EnvError, recordSource, requireSecret, resolveSecret, secret, type AppEnv, type SecretSource } from "../src/index";
import { ephemeralSecret } from "../src/secrets";
import { freshSecret, newProcess, plainWords, rawLogger } from "./helpers";

afterEach(() => {
  newProcess();
  clearSecrets();
});

/** A vault-style source: a prefetched, allow-listed field map, as a driver would hold it. */
function fakeVault(fields: Record<string, string>, allow: readonly string[]): SecretSource & { reads: string[] } {
  const reads: string[] = [];
  return { name: "vault", reads, read: (v) => (reads.push(v), allow.includes(v) ? fields[v] : undefined) };
}

describe("secret resolution", () => {
  it("SecretSource precedence: env over vault over stored over absent", () => {
    const [a, b, c] = [freshSecret(), freshSecret(), freshSecret()];
    const env = envSource({ API_SECRET: a });
    const vault = fakeVault({ API_SECRET: b }, ["API_SECRET"]);
    const stored = recordSource("stored", { API_SECRET: c });
    const at = (sources: SecretSource[]) => resolveSecret("API_SECRET", { policy: "require", sources, appEnv: "production" });
    expect(at([env, vault, stored])).toEqual({ value: a, from: "env", problems: [] });
    expect(at([envSource({}), vault, stored])).toMatchObject({ value: b, from: "vault" });
    expect(at([envSource({ API_SECRET: " " }), fakeVault({}, []), stored])).toMatchObject({ value: c, from: "stored" });
    const none = at([envSource({}), fakeVault({}, []), recordSource("stored", {})]);
    expect(none).toEqual({ value: undefined, from: null, problems: [{ key: "API_SECRET", severity: "error", message: "API_SECRET is required in production and is unset" }] });
    expect(resolveSecret("API_SECRET", { policy: "optional", sources: [envSource({})], appEnv: "production" })).toEqual({ value: undefined, from: null, problems: [] });
  });

  it("a placeholder in a higher source counts as unset; the vault's value is used and nothing is logged", () => {
    const value = freshSecret();
    const { logger, calls } = rawLogger();
    const vault = fakeVault({ API_SECRET: value, OTHER: freshSecret() }, ["API_SECRET"]);
    const r = resolveSecret("API_SECRET", { policy: "require", sources: [envSource({ API_SECRET: ["CHANGE", "ME"].join("_") }), vault], appEnv: "production", logger });
    expect(r.value).toBe(value);
    expect(r.from).toBe("vault");
    expect(r.problems).toEqual([{ key: "API_SECRET", severity: "warning", message: "API_SECRET in source env holds a placeholder, which counts as unset" }]);
    expect(calls).toEqual([]);
    assertNoLeak(r.problems, [value]);
    expect(vault.read("OTHER")).toBeUndefined();
  });

  it("[INV-core-config-env-6] a source that fails refuses rather than falling through to a lower, possibly stale, source", () => {
    const failing: SecretSource = { name: "vault", read: () => { throw new Error("connection refused"); } };
    const stale = recordSource("stored", { API_SECRET: freshSecret() });
    const r = resolveSecret("API_SECRET", { policy: "require", sources: [failing, stale], appEnv: "production" });
    expect(r.value).toBeUndefined();
    expect(r.problems).toEqual([{ key: "API_SECRET", severity: "error", message: "API_SECRET could not be read from source vault; refusing rather than falling through to a lower source" }]);
    expect(() => requireSecret("API_SECRET", { sources: [failing, stale], appEnv: "development" })).toThrow(EnvError);
  });

  it("rejects a retired default and a short value in production, warns outside it, and names only the variable", () => {
    const retired = "retired-" + freshSecret(30);
    for (const [value, why] of [[retired, /committed development value/], [freshSecret(20), /is 20 characters, under the minimum of 32/]] as const) {
      const prod = resolveSecret("API_SECRET", { policy: "require", sources: [envSource({ API_SECRET: value })], appEnv: "production", denylist: [retired] });
      expect(prod.value).toBeUndefined();
      expect(prod.problems[0]?.message).toMatch(why);
      expect(prod.problems[0]?.severity).toBe("error");
      let thrown: unknown;
      try {
        requireSecret("API_SECRET", { sources: [envSource({ API_SECRET: value })], appEnv: "staging", denylist: [retired] });
      } catch (e) {
        thrown = e;
      }
      expect(thrown).toBeInstanceOf(EnvError);
      assertNoLeak([prod.problems, (thrown as Error).message], [value]);
      const dev = resolveSecret("API_SECRET", { policy: "require", sources: [envSource({ API_SECRET: value })], appEnv: "development", denylist: [retired] });
      expect(dev.value).toBe(value);
      expect(dev.problems[0]?.severity).toBe("warning");
    }
    expect(requireSecret("API_SECRET", { sources: [envSource({ API_SECRET: retired })], appEnv: "production" })).toBe(retired);
    const long = freshSecret(600);
    const refused = resolveSecret("API_SECRET", { policy: "require", sources: [envSource({ API_SECRET: long })], appEnv: "production", denylist: [long] });
    expect([refused.value, refused.problems.map((p) => p.message)]).toEqual([undefined, ["API_SECRET holds a committed development value (source env); refused in production"]]);
  });

  it("[INV-core-config-env-5] an ephemeral secret exists only outside production, only where declared, is random, stable per process and warned about once by name", () => {
    const { logger, calls } = rawLogger();
    const spec = { SESSION_SECRET: secret({ required: true, ephemeralOk: true, doc: "Sessions." }), API_SECRET: secret({ required: true, doc: "Api." }) } as const;
    const first = composeEnv([spec], { APP_ENV: "development" }, { logger });
    const again = composeEnv([spec], { APP_ENV: "test" }, { logger });
    expect(first.env.SESSION_SECRET).toMatch(/^[0-9a-f]{64}$/);
    expect(again.env.SESSION_SECRET).toBe(first.env.SESSION_SECRET);
    expect(first.env.API_SECRET).toBeUndefined();
    expect(first.envProblems).toEqual(["API_SECRET is unset and is required"]);
    expect(calls.map((c) => [c.level, c.msg, (c.fields as { variable?: string }).variable])).toEqual([["warn", "ephemeral secret", "SESSION_SECRET"]]);
    assertNoLeak(calls, [first.env.SESSION_SECRET ?? ""]);
    expect(ephemeralNames()).toEqual(["SESSION_SECRET"]);
    expect(knownSecretLabels().some((k) => k.label === "SESSION_SECRET")).toBe(true);
    newProcess();
    expect(composeEnv([spec], {}, { logger }).env.SESSION_SECRET).not.toBe(first.env.SESSION_SECRET);
    const prod = composeEnv([spec], { APP_ENV: "production" }, { logger });
    expect(prod.env.SESSION_SECRET).toBeUndefined();
    expect(prod.envProblems).toContain("SESSION_SECRET is unset and is required in production");
    expect(resolveSecret("X_SECRET", { policy: "require", sources: [], appEnv: "production", ephemeralOk: true }).value).toBeUndefined();
    expect(resolveSecret("X_SECRET", { policy: "require", sources: [], appEnv: "development", ephemeralOk: true, logger }).from).toBe("ephemeral");
    expect(resolveSecret("Y_SECRET", { policy: "require", sources: [], appEnv: "development", logger }).value).toBeUndefined();
  });

  it("an ephemeral value is never derived from its name or from a literal", () => {
    const { logger } = rawLogger();
    const seen = new Set<string>();
    for (let i = 0; i < 20; i += 1) {
      newProcess();
      seen.add(ephemeralSecret("SESSION_SECRET", logger));
    }
    expect(seen.size).toBe(20);
  });

  it("[INV-core-config-env-11] a secret the redaction registry cannot learn is refused in production and falls through elsewhere", () => {
    const value = plainWords(4_097);
    const stored = freshSecret(40);
    const sources = [envSource({ API_SECRET: value }), recordSource("stored", { API_SECRET: stored })];
    const prod = resolveSecret("API_SECRET", { policy: "require", sources, appEnv: "production" });
    expect(prod.value).toBeUndefined();
    expect(prod.problems.map((p) => [p.severity, p.message])).toEqual([["error", expect.stringMatching(/^API_SECRET in source env cannot be added to the log redaction registry .*; refused in production$/)]]);
    const dev = resolveSecret("API_SECRET", { policy: "require", sources, appEnv: "development" });
    expect([dev.value === stored, dev.from, dev.problems.map((p) => p.severity)]).toEqual([true, "stored", ["warning"]]);
    expect(knownSecretLabels().map((l) => l.length)).toEqual([stored.length]);
    assertNoLeak([prod.problems, dev.problems], [value]);
  });

  it("[INV-core-config-env-1] resolveSecret reads a deployment outside the four as production", () => {
    const sources = [envSource({ API_SECRET: freshSecret(12) })];
    const odd = "preview" as AppEnv;
    expect(resolveSecret("API_SECRET", { policy: "require", sources, appEnv: odd }).problems).toEqual([
      { key: "API_SECRET", severity: "error", message: "API_SECRET is 12 characters, under the minimum of 32 (source env); refused in production" },
    ]);
    const unset = resolveSecret("API_SECRET", { policy: "require", sources: [envSource({})], appEnv: odd, ephemeralOk: true });
    expect([unset.value, unset.from, ephemeralNames()]).toEqual([undefined, null, []]);
  });

  it("[INV-core-config-env-11] a full redaction registry refuses a new production secret with its own message", () => {
    while (knownSecretLabels().length < 256) rememberSecret(freshSecret(40));
    const value = freshSecret(48);
    const r = resolveSecret("API_SECRET", { policy: "require", sources: [envSource({ API_SECRET: value })], appEnv: "production" });
    expect(r.problems.map((p) => p.message)).toEqual(["API_SECRET in source env cannot be added to the log redaction registry: it is full (256 secrets held); refused in production"]);
    const c = composeEnv([{ API_SECRET: secret({ required: true, doc: "An API secret." }) }], { APP_ENV: "production", API_SECRET: value });
    expect(c.envProblems).toEqual(["API_SECRET cannot be added to the log redaction registry: it is full (256 secrets held); refused in production"]);
    assertNoLeak([r.problems, c.problems], [value]);
  });

  it("each found value is remembered for log redaction, labelled by name", () => {
    const value = freshSecret();
    resolveSecret("API_SECRET", { policy: "optional", sources: [envSource({ API_SECRET: value })], appEnv: "production" });
    expect(knownSecretLabels()).toEqual([{ label: "API_SECRET", length: value.length }]);
  });
});
