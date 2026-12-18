import { describe, expect, it } from "vitest";
import { assertNoLeak, captureLogs, createLogger, createRedactor, DEFAULT_DETECTORS, redactText } from "../src/index";

// Secret-shaped strings are built at test time from pieces, never committed whole.
const j = (...p: string[]): string => p.join("");
const red = (n: number): string => `[redacted:${n}chars]`;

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

  it("[INV-core-observability-19] extraKeys name text labels too: in a message, a query and a logger built with that redactor", () => {
    const r = createRedactor({ extraKeys: ["pan", "mfa_code"] });
    expect(r.text("mfa_code: 482913")).toBe(`mfa_code: ${red(6)}`);
    expect(r.text(`login pan=${j("ABCDE", "1234F")} panel=open`)).toBe(`login pan=${red(10)} panel=open`);
    expect(r.text("/verify?mfa_code=482913&n=1")).toBe(`/verify?mfa_code=${red(6)}&n=1`);
    expect(redactText(`login pan=${j("ABCDE", "1234F")}`)).toBe(`login pan=${j("ABCDE", "1234F")}`); // not a default credential word
    const cap = captureLogs();
    try {
      createLogger({ service: "svc", redact: r }).info(`login pan=${j("ABCDE", "1234F")}`, { note: "mfa_code: 482913" });
      assertNoLeak(cap.lines().join("\n"), [j("ABCDE", "1234F"), "482913"]);
    } finally {
      cap.restore();
    }
  });
});
