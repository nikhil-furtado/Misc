import { afterEach, describe, expect, it } from "vitest";
import { containsCredentialShape, createRedactor, DEFAULT_DETECTORS, redactDeep, redactText, clearSecrets, assertNoLeak } from "../src/index";

// Secret-shaped strings are built at test time from pieces, never committed whole.
const j = (...p: string[]): string => p.join("");
const SK = j("sk-", "live-", "9f2b7c4d", "1e8a6350bd41");
const AKID = j("AKIA", "IOSFODNN7", "EXAMPLE");
const JWT = j("eyJhbGciOiJIUzI1NiJ9", ".", "eyJzdWIiOiIxMjM0NTY3ODkwIn0", ".", "dozjgNryP4J3jVmNHl0w5N_XgL0n3I9P");
const counted = (v: unknown) => createRedactor().counted(v);
const red = (n: number): string => `[redacted:${n}chars]`;

afterEach(() => clearSecrets());

function providerFiveHundred(): Record<string, unknown> {
  return {
    status: 500,
    request: {
      method: "POST",
      url: "https://api.vendor.test/v1/generations",
      headers: { "content-type": "application/json", authorization: `Bearer ${SK}`, "x-api-key": SK, "user-agent": "app/1.0" },
    },
    body: { error: { type: "server_error", message: `The key ${SK} could not be validated`, session_token: JWT } },
    cloud: { accessKeyId: AKID },
    cause: new Error(`Upstream 500 while authenticating with ${SK}`),
  };
}

describe("redaction of a provider error nobody in the app constructed", () => {
  it("a provider 500 echoing its request headers leaves no credential anywhere, and the layer counts it", () => {
    const { value, redactions } = counted(providerFiveHundred());
    expect(redactions).toBeGreaterThan(0);
    assertNoLeak(value, [SK, AKID, JWT]);
    expect(JSON.stringify(value)).toContain("[redacted:");
    expect(containsCredentialShape(value)).toBe(false);
  });

  it("status, method, url and shape stay readable", () => {
    const v = redactDeep(providerFiveHundred()) as { status: number; request: { method: string; url: string } };
    expect(v.status).toBe(500);
    expect(v.request.method).toBe("POST");
    expect(v.request.url).toBe("https://api.vendor.test/v1/generations");
  });

  it("any value under a credential name is replaced whole, numbers included, with its length", () => {
    const { value, redactions } = counted({ apiKey: j("hunt", "er2"), nested: { password: Number(j("123", "45")) } });
    expect(value).toEqual({ apiKey: red(7), nested: { password: red(5) } });
    expect(redactions).toBe(2);
  });

  it("zero redactions is a claim: clean input reports zero, a credential reports more", () => {
    expect(counted({ item: "kettle", amountMinor: 1200 }).redactions).toBe(0);
    expect(counted("nothing to see").redactions).toBe(0);
    expect(counted(`Authorization: Bearer ${SK}`).redactions).toBeGreaterThan(0);
  });

  it("ordinary prose, timestamps, UUIDs and storage paths are not shredded", () => {
    for (const s of [
      "Palette drift: dominant #C1440E is 11.4 from the nearest approved colour",
      "at 2026-08-25T11:27:36.361Z the call failed",
      "record 7f3a1c9e-4b21-4c8d-9e10-2a5b6c7d8e9f raised a P1",
      "wrote region-1/t/abc/b/def/assets/x.png",
      "## Key recommendations",
      "Key takeaways: ship it.",
      "Basic understanding of the market",
      "Key decision-making authority",
      "max_tokens=4096 and api_request_duration_ms=12",
    ]) expect(redactText(s), s).toBe(s);
  });
});

describe("credentials named by their label, in every form a log carries", () => {
  const rows: [string, string, string, string][] = [
    ["url query api_key", `GET https://api.example.test/v1/gen?api_key=${j("A1b2C3d4", "E5f6G7h8")}&n=4`, j("A1b2C3d4", "E5f6G7h8"), "?api_key="],
    ["url query access_token", `https://x.test/g?access_token=${j("zzz-111-", "yyy-222-xxx-333")}`, j("zzz-111-", "yyy-222-xxx-333"), "?access_token="],
    ["oauth code in a callback", `/callback?state=abc&code=${j("4/0Ab", "Cdef")}`, j("4/0Ab", "Cdef"), "&code="],
    ["hyphen-separated value", `key=${j("ab12cd34-", "ef56-7890-ab12-cd34ef567890")}`, j("ab12cd34-", "ef56-7890-ab12-cd34ef567890"), "key="],
    ["dot-separated value", `token: ${j("abc123.", "def456.ghi789jklmno")}`, j("abc123.", "def456.ghi789jklmno"), "token: "],
    ["json header dump", `{"headers":{"x-api-key":"${j("Q1w2E3r4", "T5y6U7i8")}"}}`, j("Q1w2E3r4", "T5y6U7i8"), "x-api-key"],
    ["client secret", `client_secret='${j("s3cr3t-value", "-here-1234")}'`, j("s3cr3t-value", "-here-1234"), "client_secret"],
    ["password in a connection string", `postgres://app:${j("pa55", "w0rd!x")}@db.internal:5432/app`, j("pa55", "w0rd!x"), "postgres://app:"],
    ["bearer header", `Authorization: Bearer ${j("abcdefgh", "ijklmnop")}`, j("abcdefgh", "ijklmnop"), "Authorization: Bearer "],
    ["basic header", `Authorization: Basic ${j("dXNlcjpw", "YXNzd29yZA==")}`, j("dXNlcjpw", "YXNzd29yZA=="), "Basic "],
    ["key scheme", `Key ${j("Abcdefgh", "1234567")}`, j("Abcdefgh", "1234567"), "Key "],
  ];
  it("[INV-core-observability-15] Bearer, Basic, query, URL-password and labelled credentials lose their value and keep their label", () => {
    for (const [name, input, secret, label] of rows) {
      const out = redactText(input);
      expect(out, name).not.toContain(secret);
      expect(out, name).toContain(`[redacted:${secret.length}chars]`);
      expect(out, name).toContain(label);
    }
  });

  const shapes: [string, string][] = [
    ["sk- key", SK],
    ["access key id", AKID],
    ["JWT", JWT],
    ["repo token", j("ghp", "_", "abcdefghijklmnopqrstuvwxyz123456")],
    ["fine-grained repo token", j("github", "_pat_", "11ABCDEFG0123456789_abcdefghijklmnop")],
    ["google-style key", j("AIza", "SyA1234567890abcdefghijklmnopqrstuv")],
    ["chat bot token", j("xoxb", "-", "1234567890-abcdefghij")],
    ["webhook signing secret", j("whsec", "_", "MfKQ9r8GKYqrTwjUPD8ILPZIo2LaLaSw")],
    ["bot token", j("123456789", ":", "AAHdqTcvCH1vGWJxfSeofSAs0K5PALDsaw1")],
    ["prefixed token", j("pk", "_", "live_51H8abcdefGHIJ1234")],
    ["digest-length hex", "a3f1c9e0b4d2".repeat(3)],
    ["long mixed token", j("Zx9", "Qw8Er7Ty6Ui5Op4As3Df2")],
    ["private key block", j("-----BEGIN ", "PRIVATE KEY-----\nMIIEvQIBADANBgkqhkiG9w0BAQEFAASC\n", "-----END ", "PRIVATE KEY-----")],
  ];
  it.each(shapes)("the %s shape is replaced inside prose", (_name, secret) => {
    const out = redactText(`upstream said: ${secret} (retrying)`);
    expect(out).not.toContain(secret);
    expect(out).toMatch(/^upstream said: \[redacted:\d+chars\]/);
    expect(out.endsWith(" (retrying)")).toBe(true);
  });

  it("[INV-core-observability-3] is idempotent across detectors and across passes: a second pass changes nothing and counts nothing", () => {
    const input = `Authorization: Bearer ${SK} url=https://h.test/?token=${j("abcdef", "123456")} ${JWT}`;
    const once = counted(input);
    const twice = counted(once.value);
    expect(twice.value).toBe(once.value);
    expect(twice.redactions).toBe(0);
    expect(once.value).toContain(`Bearer [redacted:${SK.length}chars]`);
    const deepOnce = counted(providerFiveHundred());
    const deepTwice = counted(deepOnce.value);
    expect(deepTwice.redactions).toBe(0);
    expect(deepTwice.value).toEqual(deepOnce.value);
  });

  it("strips a credential from a nested provider error dump", () => {
    const { value, redactions } = counted({
      error: { message: "boom", config: { headers: { Authorization: `Bearer ${SK}` }, url: `https://api.example.com/v1?api_key=${j("Q1w2E3r4", "T5y6U7i8")}` } },
    });
    assertNoLeak(value, [SK, j("Q1w2E3r4", "T5y6U7i8")]);
    expect(redactions).toBeGreaterThanOrEqual(2);
  });
});

describe("the shape table is data", () => {
  it("an app adds its own shape without editing the module, and a non-global pattern still replaces every match", () => {
    const r = createRedactor({ detectors: [...DEFAULT_DETECTORS, { name: "house-token", pattern: /\bhtk_[a-z]{6}\b/ }] });
    expect(r.text("a htk_abcdef b htk_ghijkl")).toBe("a [redacted:10chars] b [redacted:10chars]");
    expect(redactText("a htk_abcdef")).toBe("a htk_abcdef");
  });

  it("personal mode removes emails, non-loopback IPv4 and home-folder user names, idempotently, and logs keep them by default", () => {
    const text = "mail someone@example.test from 10.0.0.12, local 127.0.0.1, C:\\Users\\Someone\\Desktop and /home/someone/x";
    const r = createRedactor({ personal: true });
    const out = r.text(text);
    for (const leak of ["someone@example.test", "10.0.0.12", "Someone", "/home/someone"]) expect(out).not.toContain(leak);
    expect(out).toContain("127.0.0.1");
    expect(r.counted(out).redactions).toBe(0);
    expect(redactText(text)).toContain("someone@example.test");
  });

  it("extraKeys adds the app's own credential field names", () => {
    const r = createRedactor({ extraKeys: ["pan", "otpSeed"] });
    expect(r.deep({ pan: "4111", otp_seed: "abcdef", panel: "kept" })).toEqual({ pan: "[redacted:4chars]", otp_seed: "[redacted:6chars]", panel: "kept" });
    expect(r.isSensitiveKey("customer_pan")).toBe(true);
  });
});
