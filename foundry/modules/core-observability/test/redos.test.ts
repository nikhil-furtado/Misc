import { afterEach, describe, expect, it } from "vitest";
import { captureLogs, clearSecrets, createLogger, createRedactor, DEFAULT_DETECTORS, redactText, rememberSecret } from "../src/index";
import { PERSONAL_DETECTORS } from "../src/detectors";
import { redactStringInto } from "../src/text";

// Adversarial input for every detector. A pattern with competing quantifiers, or one whose start can recur inside the
// run it consumes (`\beyJ` with `-` in its class), is quadratic or worse on these inputs; the table must stay linear.
// Sizes ascend and the loop stops at the first one over budget, so a regression fails at a small size in milliseconds
// instead of hanging the suite at the largest. A linear pass over the largest size takes a few milliseconds.
const SIZES = [8_000, 32_000, 128_000] as const;
const BUDGET_MS = 300;
const N = 80_000;

/** A start of a match for each detector, by name: every detector in the tables must have one. */
const SEEDS: Readonly<Record<string, readonly string[]>> = {
  // Built from pieces: no key block is committed. The escaped form is a PEM held in JSON (`\\n` line breaks).
  "private-key-block": [
    ["-----BEGIN ", "PRIVATE ", "KEY-----"].join(""), "-----BEGIN ", ["-----BEGIN ", "PRIVATE ", "KEY-----\\nQUJD\\"].join(""),
    // OpenPGP armor: the BLOCK word, header lines (also escaped) and a header line that never ends.
    ["-----BEGIN PGP ", "PRIVATE ", "KEY BLOCK-----"].join(""), ["-----BEGIN PGP ", "PRIVATE ", "KEY BLOCK-----\nVersion: "].join(""),
    ["-----BEGIN ", "PRIVATE ", "KEY BLOCK-----\\nComment: "].join(""), ["-----BEGIN ", "PRIVATE ", "KEY-----\n\n\n\n\n\nHash:"].join(""),
    // A header value holding backslashes (a Windows path), raw and escaped.
    ["-----BEGIN PGP ", "PRIVATE ", "KEY BLOCK-----\nComment: C:\\"].join(""), ["-----BEGIN ", "PRIVATE ", "KEY BLOCK-----\\nComment: \\\\r"].join(""),
  ],
  "url-userinfo": ["//u:", "//", "//:", "//[redacted:3chars]:"],
  bearer: ["Bearer ", "Bearer"],
  "basic-or-key-scheme": ["Basic ", "Key "],
  "url-query-credential": ["?token=", "&a", "?"],
  "authorization-header": ["Authorization: Token ", "Authorization:", "authorization=\"Digest ", "Authorization: Digest a=\""],
  "cookie-header": ["Cookie: a=", "Set-Cookie:"],
  "labelled-credential": [
    "password=", "DB_PASSWORD: ", "x_key", "\"dbPassword\":\"", "a=", "JWT_SECRET_OLD=", "password: '", "{\\\"client_secret\\\":\\\"",
    "\"password\": ", "passphrase=a ", "?pwd=",
    // Hash rockets, placeholders inside names and after a multi-word value, suffixed abbreviations.
    "\"password\" => \"", "a=>", "=>", "password=>a ", "[redacted:3chars]", "[redacted:3chars]_password=", "password=a [redacted:3chars]",
    "DB_PASS_OLD=", "pass_2_", "access_tokens=",
    // Run-together abbreviations, and an empty or placeholder value ended by `; ` (a Set-Cookie line).
    "dbpwd2=", "PWDHASH", "sid=; ", "sid=[redacted:3chars]; ", "sid=[redacted:3chars];",
  ],
  "provider-sk": ["sk-"],
  "provider-google": ["AIza"],
  "provider-access-key-id": ["AKIA"],
  "provider-repo-token": ["ghp_", "github_pat_"],
  "provider-chat-token": ["xoxb-"],
  "provider-webhook-secret": ["whsec_"],
  "bot-token": ["123456:", "1234567"],
  jwt: ["eyJ", "eyJabcdef."],
  "prefixed-token": ["sk_", "key-"],
  "hex-blob": ["ab", "0"],
  "high-entropy": ["a1", "Z", "\\n", "\\\\a", "a1==", "\\A1", "\\u"],
  email: ["a.", "a@b"],
  ipv4: ["1.", "255.255.255."],
  "home-path": ["/home/", "C:\\Users\\"],
};

/** Characters from each class a detector uses, separators included: these are what let a start recur inside a run. */
const FILLERS = ["", "-", ".", "_", " ", ":", "=", "/", "a", "1", "\"", "\t", "@", ";", "\\"] as const;

/** Three shapes per seed and filler: the pair repeated, the seed then a long run of the filler, and seed + token + filler repeated. */
function hostile(seed: string, filler: string, size: number): string[] {
  const rep = (unit: string): string => unit.repeat(Math.max(1, Math.ceil(size / Math.max(1, unit.length)))).slice(0, size);
  return [rep(seed + filler), seed + rep(filler === "" ? "a" : filler), rep(`${seed}a1${filler}`)];
}

function timed(fn: () => unknown): number {
  const t0 = performance.now();
  fn();
  return performance.now() - t0;
}

afterEach(() => clearSecrets());

describe("the ReDoS guard", () => {
  it("[INV-core-observability-7] every detector has hostile seeds, and each runs in linear time on them at ascending sizes", () => {
    const table = [...DEFAULT_DETECTORS, ...PERSONAL_DETECTORS];
    for (const d of table) expect(SEEDS[d.name], `no hostile seed for detector ${d.name}`).toBeDefined();
    for (const d of table) {
      for (const seed of SEEDS[d.name] ?? []) {
        for (const filler of FILLERS) {
          for (const size of SIZES) {
            for (const input of hostile(seed, filler, size)) {
              // A detector that scans its value in code is timed through the text pass, value scan and veto included.
              const run = "valueEnd" in d
                ? () => redactStringInto(input, { detectors: [d], learned: false, personal: false }, { n: 0 })
                : () => { d.pattern.lastIndex = 0; input.replace(d.pattern, ""); };
              const ms = timed(run);
              expect(ms, `${d.name} on ${JSON.stringify(seed + filler)} x ${size}: ${ms.toFixed(0)} ms`).toBeLessThan(BUDGET_MS);
            }
          }
        }
      }
    }
  });

  it("[INV-core-observability-7] runs of 'eyJ-' (a token start that recurs inside its own run) stay linear, alone and through a logged field", () => {
    const r = createRedactor({ personal: true, maxStringLength: 1_100_000 });
    for (const size of [16_000, 64_000, 256_000, 1_000_000]) {
      const input = "eyJ-".repeat(size / 4);
      const ms = timed(() => r.text(input));
      expect(ms, `eyJ- x ${size}: ${ms.toFixed(0)} ms`).toBeLessThan(BUDGET_MS * 2);
    }
    const cap = captureLogs();
    try {
      const log = createLogger({ service: "svc" });
      const ms = timed(() => log.info("m", { body: "eyJ-".repeat(250_000) }));
      expect(ms).toBeLessThan(BUDGET_MS * 2);
      expect(cap.records).toHaveLength(1);
    } finally {
      cap.restore();
    }
    const jwt = ["eyJhbGciOiJIUzI1NiJ9", "eyJzdWIiOiIxIn0", "c2lnbmF0dXJlLXBhcnQ"].join(".");
    expect(redactText(`x ${jwt} y`)).toBe(`x [redacted:${jwt.length}chars] y`);
  });

  it("[INV-core-observability-7] the whole redactor stays linear on the classic adversarial lines", () => {
    const inputs: [string, string][] = [
      ["a label followed by a long run of spaces and no separator", `token${" ".repeat(N)}x`],
      ["many labels each followed by spaces", `${"password    ".repeat(N / 12)}`],
      ["a label, a quote and spaces", `"api_key"${" ".repeat(N)}`],
      ["a compound name longer than the label window", `${"a_".repeat(N / 2)}password`],
      ["a long hex run ending in a word character", `${"a".repeat(N)}g`],
      ["a scheme word and prose-like hyphenated words ending in a digit", `Key ${"ab-".repeat(N / 3)}1`],
      ["Basic and slash-separated words", `Basic ${"Ab/".repeat(N / 3)}9`],
      ["URL authorities without an @", "//user:pass".repeat(N / 11)],
      ["query separators without values", "?token=&".repeat(N / 8)],
      ["an unterminated digest header", `Authorization: Digest ${"\"a\", ".repeat(N / 6)}`],
      ["cookie pairs", `Cookie: ${"a=b; ".repeat(N / 5)}`],
      ["JWT-like dotted runs", `eyJ${"a".repeat(N / 2)}.${"b".repeat(N / 2)}`],
      ["email-like runs", `${"a.".repeat(N / 2)}@`],
      ["name=value pairs without a credential", "a=".repeat(N / 2)],
      ["a credential label, then many one-letter words", `password: ${"a ".repeat(N / 2)}`],
      ["a credential label, then words as long as a name", `password: ${`${"x".repeat(127)} `.repeat(N / 128)}`],
      ["an unquoted value of quotes that never close a string", `password: ${"a\" ".repeat(N / 3)}`],
      ["credential labels each opening a quote", "\"password\":\"".repeat(N / 12)],
      ["an unterminated quoted value of backslashes", `password="${"\\".repeat(N)}`],
      ["an escaped JSON key, then escaped quotes and backslashes", `{\\"password\\":\\"${"\\\\\\\"".repeat(N / 4)}`],
      ["names longer than the name window", `${"a".repeat(200)}=x `.repeat(N / 204)],
      ["a JSON-escaped key block without an end", `${["-----BEGIN ", "PRIVATE ", "KEY-----"].join("")}${"QUJD\\n".repeat(N / 6)}`],
      ["armor header lines that repeat past their bound", `${["-----BEGIN PGP ", "PRIVATE ", "KEY BLOCK-----"].join("")}${"\nComment: x".repeat(N / 11)}`],
      ["placeholders run together", "[redacted:12chars]".repeat(N / 18)],
      ["placeholder names, each a pair", "[redacted:3chars]=".repeat(N / 18)],
      ["a credential label, then words and placeholders as long as a name", `password: ${"[redacted:3chars]a ".repeat(N / 19)}`],
      ["hash rockets without values", "a=>".repeat(N / 3)],
      ["suffixed abbreviations as labels", "x_pass_old_2_new=".repeat(N / 17)],
      ["escaped line breaks before short runs", "\\nA1b2C3d4E5".repeat(N / 12)],
    ];
    const r = createRedactor({ personal: true, maxStringLength: N * 4 });
    for (const [name, input] of inputs) {
      const ms = timed(() => r.text(input));
      expect(ms, `${name}: took ${ms.toFixed(0)} ms`).toBeLessThan(BUDGET_MS * 2);
    }
  });

  it("[INV-core-observability-7] a full registry of learned secrets over a long line stays within budget", () => {
    for (let i = 0; i < 256; i++) rememberSecret(`learned-value-${i}-${"q".repeat(i % 40)}`);
    const ms = timed(() => redactText("learned-value-".repeat(N / 14)));
    expect(ms).toBeLessThan(BUDGET_MS * 3);
  });

  it("a 32 MB string costs no more than its cut: it is cut (with a margin) before it is redacted", () => {
    const r = createRedactor();
    const ms = timed(() => r.deep({ s: "word ".repeat(6_500_000) }));
    expect(ms).toBeLessThan(BUDGET_MS);
  });
});
