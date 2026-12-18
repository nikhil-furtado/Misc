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

  it("the env loader takes concatenated, abbreviated and suffixed secret names too", () => {
    const env = {
      PGPASSWORD: j("pg-", "password-1"), MYSQL_PWD: j("my-", "sql-pwd-2"), DB_PASS: j("db-", "pass-val-3"), SMTP_PASS: j("smtp-", "pass-4"),
      GH_PAT: j("pat-", "value-5x"), AUTHTOKEN: j("auth-", "token-6x"), REDIS_PASSWORD: j("redis-", "pw-7xx"), API_KEY: j("api-", "key-8xxx"),
      STRIPE_KEY: j("stripe-", "key-9"), CLIENTSECRET: j("client-", "secret-10"), LOG_LEVEL: "debug", PUBLIC_NAME: "shop-front-name",
      // Rotation and environment suffixes after an abbreviation (the field rule and the variable rule both take them).
      DB_PASS_OLD: j("old-", "pass-val-11"), MYSQL_PWD_2: j("my-", "pwd-two-12"), SMTP_PASS_PROD: j("smtp-", "prod-13x"),
      GH_PAT_V2: j("pat-", "v2-value-14"), STRIPE_KEY_LIVE: j("live-", "key-val-15"), PASS_COUNT: "123456789", BOARDING_PASS_ID: "BP-998877",
      // Run together, in either case; the shell's working directories and a proxy bypass list are not secrets.
      DBPASS: j("run-", "together-16"), dbpass: j("lower-", "case-17x"), MYSQLPWD: j("mysql-", "pwd-18x"), PWDHASH: j("pwd-", "hash-19x"),
      DBPWD2: j("db-", "pwd-two-20"), mysqlpwd: j("my-", "lower-21x"), DB_PW: j("db-", "pw-22xx"),
      PWD: "/srv/app-folder", OLDPWD: "/srv/old-folder", NO_PROXY_BYPASS: "localhost,h.test", COMPASS: "north-west-1",
    };
    expect(rememberSecretsFromEnv(env)).toBe(22);
    const labels = knownSecretLabels().map((k) => k.label);
    for (const n of ["DB_PASS_OLD", "MYSQL_PWD_2", "SMTP_PASS_PROD", "GH_PAT_V2", "STRIPE_KEY_LIVE"]) expect(labels, n).toContain(n);
    for (const n of ["DBPASS", "dbpass", "MYSQLPWD", "PWDHASH", "DBPWD2", "mysqlpwd", "DB_PW"]) expect(labels, n).toContain(n);
    for (const n of ["PUBLIC_NAME", "PASS_COUNT", "BOARDING_PASS_ID", "LOG_LEVEL", "PWD", "OLDPWD", "NO_PROXY_BYPASS", "COMPASS"]) expect(labels, n).not.toContain(n);
    expect(redactText("opened /srv/app-folder/src/index.ts")).toBe("opened /srv/app-folder/src/index.ts");
    expect(rememberSecretsFromEnv({ PWD: "/srv/named-dir" }, { names: ["PWD"] })).toBe(1); // named on purpose: taken
    expect(redactText(`retry with ${env.MYSQL_PWD_2} and ${env.DB_PASS_OLD}`)).toBe(`retry with [redacted:${env.MYSQL_PWD_2.length}chars] and [redacted:${env.DB_PASS_OLD.length}chars]`);
  });

  it("[INV-core-observability-2] a remembered value is found percent-encoded in either case and form-encoded", () => {
    const secret = j("my secret/", "value+x");
    rememberSecret(secret);
    const upper = encodeURIComponent(secret);
    const lower = upper.replace(/%[0-9A-F]{2}/g, (m) => m.toLowerCase());
    const form = new URLSearchParams([["q", secret]]).toString().slice(2);
    for (const text of [`?q=${upper}`, `?q=${lower}`, `body q=${form}`]) {
      const out = redactText(text);
      expect(out, text).not.toContain(secret.slice(0, 5));
      expect(out, text).toContain("[redacted:");
    }
  });

  it("[INV-core-observability-2] a remembered value holding a quote or a backslash is found JSON-escaped inside JSON text", () => {
    const secret = j('quo"ted\\', "Secr3tVal");
    expect(rememberSecret(secret)).toBe(true);
    const out = redactText(`upstream body: ${JSON.stringify({ detail: `rejected ${secret}` })}`);
    assertNoLeak(out, [secret]);
    expect(out).toContain(`[redacted:${JSON.stringify(secret).length - 2}chars]`);
  });

  it("[INV-core-observability-6] a value that is not well-formed text is refused, and later redaction still works", () => {
    expect(rememberSecret(`abcdefgh${String.fromCharCode(0xd800)}`)).toBe(false);
    expect(rememberSecret(j("well-", "formed-value"))).toBe(true);
    expect(redactText(`x ${j("well-", "formed-value")}`)).toBe("x [redacted:17chars]");
  });
});

describe("which field names denote a credential", () => {
  it("credential names are credentials", () => {
    for (const n of ["apiKey", "api_key", "X-Api-Key", "accessToken", "refresh_token", "clientSecret", "private_key", "signing_key", "session_token", "sessionId", "password", "passphrase", "authorization", "credentials", "apikey", "set-cookie", "webhookSignature", "otp",
      "sessionid", "accesstoken", "authtoken", "AUTHTOKEN", "clientsecret", "refreshtoken", "secretkey", "SECRETKEY", "PGPASSWORD", "dbpassword",
      "userpassword", "csrftoken", "connect.sid", "sid", "privKey", "priv_key", "pwd", "pass", "DB_PASS", "MYSQL_PWD", "xsrf-token", "AWS_SECRET_ACCESS_KEY",
      "DB_PASS_OLD", "MYSQL_PWD_2", "SMTP_PASS_PROD", "dbPass2", "dbPwd2", "pwdHash", "pass_v3", "access_tokens", "refreshTokens", "accesstokens",
      "pwdhash", "PWDHASH", "dbpwd2", "DBPWD2", "dbpass", "DBPASS", "mysqlpwd", "rootpwd", "adminpass", "sessionsid", "passold", "github_tokens", "keystorepwd"])
      expect(isSensitiveKey(n), n).toBe(true);
  });

  it("ordinary key-named and id-named data fields are not", () => {
    for (const n of ["key", "gate_key", "model_key", "storage_key", "preview_key", "idempotency_key", "format_key", "dedupe_key", "modelKey", "storageKey", "id", "user_id", "max_tokens", "input_tokens", "signature_count", "authorName",
      "tokenizer", "secretary", "passenger", "pass_rate", "bypass", "sidebar", "monkey", "keyboard", "author", "pass_count", "boarding_pass_id", "pwd_policy",
      "sid_lookup", "total_tokens", "output_tokens", "PASS_COUNT", "compass", "passport", "trespass", "pwdpolicy", "ssid", "passes"])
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
