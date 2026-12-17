import { afterEach, describe, expect, it } from "vitest";
import { assertNoLeak, clearSecrets, createRedactor, forgetSecret, isSensitiveKey, knownSecretLabels, redactDeep, redactText, rememberSecret, rememberSecretsFromEnv } from "../src/index";
import { SECRET_CAP } from "../src/learned";

const j = (...p: string[]): string => p.join("");
afterEach(() => clearSecrets());

describe("learned secrets: matched by value, whatever their shape", () => {
  it("[INV-core-observability-2] a remembered value of no known shape is replaced in text, in nested values, in keys and in its URL-encoded form", () => {
    const secret = j("my own ", "plain words/pass+word");
    expect(redactText(`x ${secret} y`)).toBe(`x ${secret} y`); // no shape catches it
    expect(rememberSecret(secret, { label: "BOT_PASSPHRASE" })).toBe(true);
    expect(redactText(`x ${secret} y`)).toBe(`x [redacted:${secret.length}chars] y`);
    const out = redactDeep({ note: [`said ${secret}`], [secret]: 1, link: `https://h.test/?q=${encodeURIComponent(secret)}` });
    assertNoLeak(out, [secret]);
    expect(knownSecretLabels()).toEqual([{ label: "BOT_PASSPHRASE", length: secret.length }]);
  });

  it("[INV-core-observability-2] learned values can be switched off per redactor and are forgotten one by one or all at once", () => {
    const a = j("first-", "remembered");
    const b = j("second-", "remembered");
    rememberSecret(a);
    rememberSecret(b);
    expect(createRedactor({ learned: false }).text(a)).toBe(a);
    forgetSecret(a);
    expect(redactText(`${a} ${b}`)).toBe(`${a} [redacted:${b.length}chars]`);
    clearSecrets();
    expect(redactText(b)).toBe(b);
  });

  it("[INV-core-observability-6] short values are refused (they would redact common words), and the registry is bounded", () => {
    expect(rememberSecret("short")).toBe(false);
    expect(rememberSecret("   pad    ")).toBe(false);
    expect(rememberSecret(null)).toBe(false);
    expect(rememberSecret("x".repeat(5000))).toBe(false);
    expect(redactText("a short word")).toBe("a short word");
    for (let i = 0; i < SECRET_CAP; i++) expect(rememberSecret(`value-number-${i}`)).toBe(true);
    expect(rememberSecret("one-value-too-many")).toBe(false);
    expect(rememberSecret("value-number-3")).toBe(true); // already held
    expect(knownSecretLabels()).toHaveLength(SECRET_CAP);
  });

  it("[INV-core-observability-3] a remembered value that also occurs inside a placeholder never rewrites it: redaction stays idempotent", () => {
    rememberSecret("redacted:1");
    rememberSecret(j("abcdefgh", "12345678"));
    const r = createRedactor();
    const once = r.counted(`k=${j("abcdefgh", "12345678")} token=[redacted:16chars]`);
    const twice = r.counted(once.value);
    expect(twice.value).toBe(once.value);
    expect(twice.redactions).toBe(0);
  });

  it("the env loader takes secret-named variables and passwords inside URLs from a record the caller passes", () => {
    const env = {
      SESSION_SECRET: j("s3ss10n-", "secret-value"),
      DATABASE_URL: `postgres://app:${encodeURIComponent(j("p@ss", "w0rd-db"))}@db.internal/app`,
      PUBLIC_NAME: "shop-front-name",
      LOG_LEVEL: "debug",
      SHORT_TOKEN: "abc",
    };
    expect(rememberSecretsFromEnv(env)).toBe(2);
    expect(redactText(`boot ${env.SESSION_SECRET} ${j("p@ss", "w0rd-db")} shop-front-name`)).toBe(`boot [redacted:${env.SESSION_SECRET.length}chars] [redacted:11chars] shop-front-name`);
    clearSecrets();
    expect(rememberSecretsFromEnv(env, { names: ["PUBLIC_NAME"] })).toBe(1);
    expect(knownSecretLabels()).toEqual([{ label: "PUBLIC_NAME", length: 15 }]);
  });
});

describe("which field names denote a credential", () => {
  it("credential names are credentials", () => {
    for (const n of ["apiKey", "api_key", "X-Api-Key", "accessToken", "refresh_token", "clientSecret", "private_key", "signing_key", "session_token", "sessionId", "password", "passphrase", "authorization", "credentials", "apikey", "set-cookie", "webhookSignature", "otp"])
      expect(isSensitiveKey(n), n).toBe(true);
  });

  it("ordinary key-named and id-named data fields are not", () => {
    for (const n of ["key", "gate_key", "model_key", "storage_key", "preview_key", "idempotency_key", "format_key", "dedupe_key", "modelKey", "storageKey", "id", "user_id", "max_tokens", "input_tokens", "signature_count", "authorName"])
      expect(isSensitiveKey(n), n).toBe(false);
  });
});

describe("assertNoLeak", () => {
  it("finds a secret raw, JSON-escaped, URL-encoded or base64, and names only its position and form", () => {
    const s = j('quo"te/', "slash+plus");
    expect(() => assertNoLeak("clean output", [s])).not.toThrow();
    expect(() => assertNoLeak({ a: `x${s}` }, [s])).toThrow("secret #0 leaked (json form)");
    expect(() => assertNoLeak(`q=${encodeURIComponent(s)}`, ["unrelated", s])).toThrow("secret #1 leaked (url form)");
    expect(() => assertNoLeak(btoa(s), [s])).toThrow("secret #0 leaked (base64 form)");
    try { assertNoLeak(s, [s]); } catch (e) { expect(String(e)).not.toContain(s); }
    expect(() => assertNoLeak("x", ["ab"])).toThrow("shorter than 4");
  });
});
