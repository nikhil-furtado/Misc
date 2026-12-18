import { afterEach, describe, expect, it } from "vitest";
import {
  assertNoLeak, captureLogs, clearSecrets, containsCredentialShape, createLogger, createRedactor, redactDeep, redactText, rememberSecret,
} from "../src/index";

// Secret-shaped strings are built at test time from pieces, never committed whole.
const j = (...p: string[]): string => p.join("");
const SK = j("sk-", "live-", "9f2b7c4d", "1e8a6350bd41");
const AKID = j("AKIA", "IOSFODNN7", "EXAMPLE");
const JWT = j("eyJhbGciOiJIUzI1NiJ9", ".", "eyJzdWIiOiIxMjM0NTY3ODkwIn0", ".", "dozjgNryP4J3jVmNHl0w5N_XgL0n3I9P");
const counted = (v: unknown) => createRedactor().counted(v);
const red = (n: number): string => `[redacted:${n}chars]`;
/**
 * An OpenPGP armored private key with its header lines, built at run time; `nl` is the line break (`\\n` when escaped),
 * `lines` the number of 64-character body lines (190 is past 8 KB, an rsa4096 key with subkeys) and `comment` the
 * Comment header's value.
 */
const pgpArmor = (nl: string, lines = 2, comment = "rotation key, keep offline"): string => {
  const armor = (edge: string): string => j("-----", edge, " PGP ", "PRIVATE", " KEY", " BLOCK", "-----");
  const line = (k: number): string => Array.from({ length: 64 }, (_, i) => "Aa0+/Zz9Qk"[(k * 7 + i * i * 13) % 10]).join("");
  const body = [...Array.from({ length: lines }, (_, k) => line(k + 1)), j("=", line(0).slice(0, 4))];
  return [armor("BEGIN"), j("Version: ", "Tool v2.1 (gnu)"), j("Comment: ", comment), "", ...body, armor("END")].join(nl);
};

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
    ["bearer in prose", `retried with Bearer ${j("abcdefgh", "ijklmnop")} twice`, j("abcdefgh", "ijklmnop"), "Bearer "],
    ["env dump, compound name", `DB_PASSWORD=${j("hunt", "er2db")}`, j("hunt", "er2db"), "DB_PASSWORD="],
    ["aws secret with slashes", `AWS_SECRET_ACCESS_KEY=${j("wJalrXUtnFEMI/K7MDENG", "/bPxRfiCYEXAMPLEKEY")}`, j("wJalrXUtnFEMI/K7MDENG", "/bPxRfiCYEXAMPLEKEY"), "AWS_SECRET_ACCESS_KEY="],
    ["lower-case compound with spaces", `aws_secret_access_key = ${j("abc/def", "+ghi")}`, j("abc/def", "+ghi"), "aws_secret_access_key = "],
    ["camel-case json key", `{"SecretAccessKey": "${j("abc/def", "ghi")}"}`, j("abc/def", "ghi"), "\"SecretAccessKey\": \""],
    ["jwt secret", `JWT_SECRET=${j("not-so-", "random")}`, j("not-so-", "random"), "JWT_SECRET="],
    ["session secret, quoted with a space", `SESSION_SECRET="${j("keyboard", " cat")}"`, j("keyboard", " cat"), "SESSION_SECRET=\""],
    ["smtp pass", `SMTP_PASS=${j("mail", "pass1")}`, j("mail", "pass1"), "SMTP_PASS="],
    ["concatenated env name", `PGPASSWORD=${j("pg", "pass99")}`, j("pg", "pass99"), "PGPASSWORD="],
    ["yaml-ish db_password", `db_password: ${j("yam", "lpass7")}`, j("yam", "lpass7"), "db_password: "],
    ["json dbPassword", `{"dbPassword":"${j("js", "onpw42")}"}`, j("js", "onpw42"), "\"dbPassword\":\""],
    ["json userPassword", `{"userPassword": "${j("us", "erpw42")}"}`, j("us", "erpw42"), "\"userPassword\": \""],
    ["json access_key", `{"access_key":"${j("acc", "ess12")}"}`, j("acc", "ess12"), "\"access_key\":\""],
    ["bare pass", `pass=${j("pass", "word9")}`, j("pass", "word9"), "pass="],
    ["bare pwd", `login pwd=${j("p4s", "sw0")}`, j("p4s", "sw0"), "pwd="],
    ["query auth", `https://h.test/x?auth=${j("abc", "123")}&n=1`, j("abc", "123"), "?auth="],
    ["query jwt", `https://h.test/x?a=1&jwt=${j("abcd", "efgh")}`, j("abcd", "efgh"), "&jwt="],
    ["query sid", `https://h.test/x?sid=${j("s1d", "v4l")}`, j("s1d", "v4l"), "?sid="],
    ["query pass", `https://h.test/x?user=a&pass=${j("p4", "ss")}`, j("p4", "ss"), "&pass="],
    ["authorization token scheme", `Authorization: Token ${j("drf", "token")}`, j("drf", "token"), "Authorization: Token "],
    ["bare authorization value", `Authorization: ${j("raw", "value")}`, j("raw", "value"), "Authorization: "],
    ["url password with an empty user (redis)", `redis://:${j("p4ss", "w0rdZ")}@cache.test:6379`, j("p4ss", "w0rdZ"), "redis://:"],
    ["url password with an empty user (postgres)", `postgres://:${j("pg", "Secr3t")}@db.test/app`, j("pg", "Secr3t"), "postgres://:"],
  ];
  it("[INV-core-observability-15] Bearer, Basic, query, URL-password and labelled credentials lose their value and keep their label", () => {
    for (const [name, input, secret, label] of rows) {
      const out = redactText(input);
      expect(out, name).not.toContain(secret);
      expect(out, name).toContain(`[redacted:${secret.length}chars]`);
      expect(out, name).toContain(label);
    }
  });

  /** Each spelling of a labelled credential in text that a suffix, a quote, an escape or a long name used to defeat. */
  const labelled: [string, string, string, string][] = [
    ["rotation suffix", `JWT_SECRET_OLD=${j("old", "Jwt-s3cret")}`, j("old", "Jwt-s3cret"), "JWT_SECRET_OLD="],
    ["numbered suffix", `DB_PASSWORD_2=${j("seco", "nd-pw9")}`, j("seco", "nd-pw9"), "DB_PASSWORD_2="],
    ["version suffix", `API_KEY_V2=${j("v2", "keyvalue7")}`, j("v2", "keyvalue7"), "API_KEY_V2="],
    ["environment suffix", `STRIPE_SECRET_KEY_LIVE=${j("live", "Val-88x")}`, j("live", "Val-88x"), "STRIPE_SECRET_KEY_LIVE="],
    ["previous-value suffix", `SESSION_SECRET_PREVIOUS=${j("prev", "ious-9")}`, j("prev", "ious-9"), "SESSION_SECRET_PREVIOUS="],
    ["hash suffix", `PASSWORD_HASH=${j("$2b$10$", "abcdefghij")}`, j("$2b$10$", "abcdefghij"), "PASSWORD_HASH="],
    ["digit suffix", `password1=${j("first", "Pw!x")}`, j("first", "Pw!x"), "password1="],
    ["yaml secret_key_base", `secret_key_base: ${j("base", "value42")}`, j("base", "value42"), "secret_key_base: "],
    ["quoted, spaces", JSON.stringify({ password: j("my secret", " phrase") }), j("my secret", " phrase"), "\"password\":\""],
    ["quoted, four words", JSON.stringify({ password: j("correct horse", " battery staple") }), j("correct horse", " battery staple"), "\"password\":\""],
    ["quoted, comma and bang", JSON.stringify({ password: j("p@ss,", "word!1") }), j("p@ss,", "word!1"), "\"password\":\""],
    ["quoted, closing brace", JSON.stringify({ password: j("ab}", "cdefgh") }), j("ab}", "cdefgh"), "\"password\":\""],
    ["quoted, escaped quote inside", JSON.stringify({ password: j('ab"', "cd\\ef") }), JSON.stringify(j('ab"', "cd\\ef")).slice(1, -1), "\"password\":\""],
    ["unquoted, inner quote", `DB_PASSWORD=${j('ab"', "cdef")} next=1`, j('ab"', "cdef"), "DB_PASSWORD="],
    ["unquoted inside a JSON string", JSON.stringify({ note: `retry with password=${j("in", "Json9")}`, n: 1 }), j("in", "Json9"), "password="],
    ["unquoted, semicolon", `DB_PASSWORD=${j("Xy7;", "kLm9pQ2")}`, j("Xy7;", "kLm9pQ2"), "DB_PASSWORD="],
    ["double-quoted, two words", `DB_PASSWORD="${j("hunter2", " hunter3")}"`, j("hunter2", " hunter3"), "DB_PASSWORD=\""],
    ["single-quoted, three words", `password: '${j("my secret", " words")}'`, j("my secret", " words"), "password: '"],
    ["unquoted, three words", `passphrase=${j("blue monkey", " river")}`, j("blue monkey", " river"), "passphrase="],
    ["unquoted, ampersand", `password: ${j("Tr0ub4dor", "&3")}`, j("Tr0ub4dor", "&3"), "password: "],
    ["json in a json string", JSON.stringify(JSON.stringify({ client_secret: j("in", "ner secret") })), j("in", "ner secret"), "client_secret\\\":\\\""],
    ["long name", `MY_SERVICE_POSTGRESQL_CLUSTER_PRIMARY_CONNECTION_PASSWORD=${j("long", "Name-pw1")}`, j("long", "Name-pw1"), "CONNECTION_PASSWORD="],
    ["json number literal", JSON.stringify({ pin_password: 1234567, user: "u" }), "1234567", "\"pin_password\":"],
    // An abbreviation followed by rotation or environment suffixes, and a qualified plural token name.
    ["abbreviation, rotation suffix", `DB_PASS_OLD=${j("blue ", "falcon old")}`, j("blue ", "falcon old"), "DB_PASS_OLD="],
    ["abbreviation, numbered suffix", `MYSQL_PWD_2=${j("gr33n", "-meadow")}`, j("gr33n", "-meadow"), "MYSQL_PWD_2="],
    ["abbreviation, environment suffix", `SMTP_PASS_PROD: ${j("mail ", "relay word")}`, j("mail ", "relay word"), "SMTP_PASS_PROD: "],
    ["abbreviation, camel digits", JSON.stringify({ dbPwd2: j("camel", "Pw-42x") }), j("camel", "Pw-42x"), "\"dbPwd2\":\""],
    ["qualified plural tokens", `access_tokens=${j("ab12cd", "34ef56")}`, j("ab12cd", "34ef56"), "access_tokens="],
    // Run together, whatever the case: the rule does not depend on a camel or separator split.
    ["run together, lower case", JSON.stringify({ pwdhash: j("lower ", "hash 1") }), j("lower ", "hash 1"), "\"pwdhash\":\""],
    ["run together, upper case", `PWDHASH=${j("upper", "Hash-2x")}`, j("upper", "Hash-2x"), "PWDHASH="],
    ["run together, digits", `dbpwd2: ${j("digit", "s-two-3")}`, j("digit", "s-two-3"), "dbpwd2: "],
    ["run together, upper digits", `DBPWD2=${j("UPPER", "digits4")}`, j("UPPER", "digits4"), "DBPWD2="],
    ["run together, prefix", `dbpass=${j("pre", "fix-pw-5")}`, j("pre", "fix-pw-5"), "dbpass="],
    ["run together, upper prefix", `DBPASS=${j("UP", "prefix-6")}`, j("UP", "prefix-6"), "DBPASS="],
    ["run together, pwd after a name", `mysqlpwd=${j("mysql", "word-7x")}`, j("mysql", "word-7x"), "mysqlpwd="],
    ["short abbreviation pw", `DB_PW=${j("short", "Pw-8x")}`, j("short", "Pw-8x"), "DB_PW="],
    ["short abbreviation pswd", `db_pswd: ${j("ps", "wd-9xx")}`, j("ps", "wd-9xx"), "db_pswd: "],
    // Ruby and PHP dumps: `=>` is a separator, and the value after it is read as usual.
    ["hash rocket, Rails parameters", `Parameters: {"user"=>{"password"=>"${j("two ", "words here")}"}}`, j("two ", "words here"), "\"password\"=>\""],
    ["hash rocket, spaced", `{"password" => "${j("spaced ", "rocket 9")}"}`, j("spaced ", "rocket 9"), "\"password\" => \""],
    ["hash rocket, PHP single quotes", `array('password' => '${j("php ", "quoted x")}')`, j("php ", "quoted x"), "'password' => '"],
    // A JSON body held in a JSON string whose password holds a quote or a backslash: one level deeper of escapes.
    ["nested JSON, quote in the value", JSON.stringify({ body: JSON.stringify({ password: j('a"b', " rest of it") }) }),
      JSON.stringify(JSON.stringify(j('a"b', " rest of it")).slice(1, -1)).slice(1, -1), "password\\\":\\\""],
    ["nested JSON, backslash in the value", JSON.stringify({ body: JSON.stringify({ password: j("c:\\", "dir two") }) }),
      JSON.stringify(JSON.stringify(j("c:\\", "dir two")).slice(1, -1)).slice(1, -1), "password\\\":\\\""],
  ];
  it("[INV-core-observability-19] labelled credentials in text: a suffixed or long name, a quoted value with spaces or punctuation, an escaped JSON key, several words", () => {
    for (const [name, input, secret, label] of labelled) {
      const out = redactText(input);
      expect(out, name).not.toContain(secret);
      expect(out, name).toContain(`[redacted:${secret.length}chars]`);
      expect(out, name).toContain(label);
      expect(createRedactor().counted(out).redactions, name).toBe(0);
    }
    expect(redactText(JSON.stringify({ password: j("pw", "123"), user: "someone" }))).toBe(`{"password":"${red(5)}","user":"someone"}`);
    expect(redactText(`user=bob password=${j("x9", "y8z7")} status=200`)).toBe(`user=bob password=${red(6)} status=200`);
    expect(redactText(`https://h.test/x?pwd=${j("ab", "c")}&n=1`)).toBe(`https://h.test/x?pwd=${red(3)}&n=1`);
    expect(redactText(`token_count: 1234567`)).toBe(`token_count: ${red(7)}`); // the field rule says token_count is a credential name
    // The rest of a quoted nested password after its escaped quote is part of the value, never written after the placeholder.
    const quoted = JSON.stringify({ body: JSON.stringify({ password: j('a"b', " rest of it"), user: "u" }) });
    expect(redactText(quoted)).toBe(`{"body":"{\\"password\\":\\"${red(17)}\\",\\"user\\":\\"u\\"}"}`);
    expect(redactText(`{"password" => "x y", "user" => "u"}`)).toBe(`{"password" => "${red(3)}", "user" => "u"}`);
    expect(redactText(`password => ${j("rock", "et9")} user => bob`)).toBe(`password => ${red(7)} user => bob`);
  });

  it("[INV-core-observability-19] the same spellings never reach a sink through log.info, in the message or in a non-credential field", () => {
    const cap = captureLogs();
    try {
      const log = createLogger({ service: "svc" });
      const redis = `redis://:${j("p4ss", "w0rdZ")}@cache.test:6379`;
      log.info(redis, { redisUrl: redis });
      for (const [, input] of labelled) log.info(input, { note: input });
      const lines = cap.lines().join("\n");
      assertNoLeak(lines, [j("p4ss", "w0rdZ"), ...labelled.map(([, , secret]) => secret).filter((s) => s.length >= 7)]);
    } finally {
      cap.restore();
    }
  });

  it("[INV-core-observability-15] a value only partly replaced by a remembered secret loses the rest too", () => {
    rememberSecret(j("Sup3r", "Secr3tV"));
    const out = redactText(`password=${j("Sup3r", "Secr3tV")}-${j("tail", "Secr3tPart")}`);
    expect(out).not.toContain("tailSecr3tPart");
    expect(createRedactor().counted(out).redactions).toBe(0);
  });

  it("[INV-core-observability-15] an Authorization or Cookie value past any length keeps nothing", () => {
    const long = j("Tok", "en9").repeat(800);
    expect(redactText(`Authorization: Token ${long}`)).toBe(`Authorization: Token ${red(long.length)}`);
    const cookie = j("ck", "v4l").repeat(1100);
    expect(redactText(`Cookie: sid=${cookie}`)).toBe(`Cookie: sid=${red(cookie.length)}`);
  });

  it("[INV-core-observability-15] a JSON-escaped private key (a service-account file) loses its whole body", () => {
    let seed = 7;
    const range = (from: string, n: number): string => Array.from({ length: n }, (_, i) => String.fromCharCode(from.charCodeAt(0) + i)).join("");
    const b64 = [range("A", 26), range("a", 26), range("0", 10), "+/"].join("");
    const body = Array.from({ length: 1624 }, () => b64[(seed = (seed * 1103515245 + 12345) % 2147483648) % 64]).join("");
    const lines = body.match(/.{1,64}/g) ?? [];
    const pem = [j("-----BEGIN ", "PRIVATE KEY-----"), ...lines, j("-----END ", "PRIVATE KEY-----"), ""].join("\n");
    const out = redactText(JSON.stringify({ type: "service_account", private_key: pem, client_email: "svc@example.test" }));
    for (const line of lines) expect(out).not.toContain(line.slice(0, 12));
    expect(out).toContain('"type":"service_account"');
    expect(out).toContain("svc@example.test");
    // Under a name that says nothing, the block's own shape takes the whole escaped body.
    const escaped = JSON.stringify(pem).slice(1, -1);
    expect(redactText(JSON.stringify({ material: pem }))).toBe(`{"material":"${red(escaped.length - 2)}\\n"}`);
  });

  it("[INV-core-observability-15] a Cookie or Set-Cookie line keeps its cookie names and loses every value", () => {
    const sess = j("s3ss", "ionvalue");
    const csrf = j("cs", "rf");
    const out = redactText(`Cookie: session=${sess}; csrftoken=${csrf}\nSet-Cookie: sid=${sess}; Path=/; HttpOnly`);
    expect(out).toBe(`Cookie: session=${red(sess.length)}; csrftoken=${red(csrf.length)}\nSet-Cookie: sid=${red(sess.length)}; Path=/; HttpOnly`);
    const json = redactText(JSON.stringify({ headers: { cookie: `connect.sid=${sess}`, host: "h.test" } }));
    expect(json).toBe(`{"headers":{"cookie":"connect.sid=${red(sess.length)}","host":"h.test"}}`);
    expect(redactText("cookie: we use them sparingly")).toBe("cookie: we use them sparingly");
  });

  it("[INV-core-observability-15] an Authorization value goes whole: a token followed by prose, an unknown scheme, a Digest parameter list", () => {
    const tok = j("abc123", "tokenvalue");
    expect(redactText(`Authorization: ${tok} was rejected`)).toBe(`Authorization: ${red(tok.length + 13)}`);
    expect(redactText(`authorization: Custom ${tok}`)).toBe(`authorization: ${red(tok.length + 7)}`);
    expect(redactText(`Proxy-Authorization: Basic ${j("dXN", "lcg==")}`)).toBe(`Proxy-Authorization: Basic ${red(8)}`);
    const params = `username="u", realm="r", nonce="${j("dcd98b", "7102dd2f0e8b11d0f600bfb0c093")}", response="${j("6629fae4", "9393a05397450978507c4ef1")}"`;
    // The closing quote before a line end stays: in pretty-printed JSON that quote ends the string.
    expect(redactText(`Authorization: Digest ${params}\nHost: h.test`)).toBe(`Authorization: Digest ${red(params.length - 1)}"\nHost: h.test`);
    const json = JSON.stringify({ authorization: `Digest ${params}`, host: "h.test" });
    const out = redactText(json);
    assertNoLeak(out, [j("dcd98b", "7102dd2f0e8b11d0f600bfb0c093")]);
    expect(out).toMatch(/^\{"authorization":"Digest \[redacted:\d+chars\]","host":"h\.test"\}$/);
    expect(createRedactor().counted(out).redactions).toBe(0);
  });

  it("labels decide by the whole name: data names before a separator stay readable, a credential after one is still found", () => {
    for (const s of ["gate_key=wide-crop-4", "monkey=bananas123", "max_tokens=409600 input_tokens=12345", "user_id=12345678", "passenger=Somebody", "tokenizer=bpe-v2-base",
      "pass_count=12 pass_rate=0.75 boarding_pass_id=BP-4471", "compass=north-west bypass=local-only passenger=Some passport=X12-77", "{\"pass_count\" => 3, \"pwd_policy\" => \"strict\"}"])
      expect(redactText(s), s).toBe(s);
    expect(redactText(`config: password=${j("hid", "den12")}`)).toBe(`config: password=${red(8)}`);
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
    ["JSON-escaped private key block", j("-----BEGIN ", "PRIVATE KEY-----\\nMIIEvQIBADANBgkqhkiG9w0BAQEFAASC\\nMIIEvQIBADANBgkqh+/=\\n", "-----END ", "PRIVATE KEY-----")],
    ["OpenPGP armored private key", pgpArmor("\n")],
    ["JSON-escaped OpenPGP armored private key", pgpArmor("\\n")],
    ["OpenPGP armor longer than 8192 characters", pgpArmor("\n", 190)],
    ["JSON-escaped OpenPGP armor longer than 8192 characters", JSON.stringify(pgpArmor("\n", 190)).slice(1, -1)],
    ["OpenPGP armor with a backslash in a Comment line", pgpArmor("\n", 6, j("C:\\", "keys\\", "main.asc"))],
    ["JSON-escaped OpenPGP armor with a backslash in a Comment line", JSON.stringify(pgpArmor("\n", 6, j("C:\\", "keys\\", "main.asc"))).slice(1, -1)],
  ];
  it("[INV-core-observability-15] an armor past 8 KB, or with a backslash in a header line, loses every body line", () => {
    for (const armored of [pgpArmor("\n", 190), pgpArmor("\n", 6, j("C:\\", "keys\\", "main.asc"))]) {
      expect(armored.length).toBeGreaterThan(armored.includes("C:") ? 400 : 8192);
      const out = redactText(`upstream said: ${armored} (retrying)`);
      for (const bodyLine of armored.split("\n").filter((l) => l.length === 64)) expect(out).not.toContain(bodyLine.slice(0, 12));
    }
  });

  it("[INV-core-observability-15] a token after a raw backslash (a domain user, a Windows path) goes whole", () => {
    const tok = j("A1b2C3d4E5", "f6G7h8I9j0");
    expect(redactText(`DOMAIN\\${tok} and C:\\keys\\${tok}`)).toBe(`DOMAIN\\${red(20)} and C:\\keys\\${red(20)}`);
  });
  it.each(shapes)("the %s shape is replaced inside prose", (_name, secret) => {
    const out = redactText(`upstream said: ${secret} (retrying)`);
    expect(out).not.toContain(secret);
    expect(out).toBe(`upstream said: ${red(secret.length)} (retrying)`);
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
    // A short query credential inside a JSON string inside a JSON string (a transport redacting again), a multi-word value
    // stopped at a pair whose name a later detector redacts, a token as a URL user, a token after an escaped line break,
    // and a hash-rocket dump: the first pass is final.
    const again = [
      JSON.stringify({ msg: JSON.stringify({ url: "/cb?pwd=ab" }) }),
      JSON.stringify({ msg: JSON.stringify({ url: `/cb?pwd=${j("abcd", "ef")}` }) }),
      `password=x ${"ab12".repeat(8)}=1`,
      `token: abc ${j("ghp_", "abcdefghijklmnopqrstuvwxyz123456")}=1`,
      `https://${j("A1b2C3d4E5", "f6G7h8I9j0K")}@git.example.test/repo.git`,
      JSON.stringify({ msg: `line one\n${j("A1b2C3d4E5", "f6G7h8I9j0K")}`, n: 1 }),
      `{"user"=>{"password"=>"two words", "${j("A1b2C3d4E5", "f6G7h8I9j0K")}"=>"x"}}`,
      `${j("A1b2C3d4E5", "f6G7h8I9j0K")}-key=value`,
      `Set-Cookie: sid=${j("s3ss", "ionvalue")}; Secure; HttpOnly; SameSite=Lax`,
      "Set-Cookie: sid=; Max-Age=0; Path=/",
      JSON.stringify({ headers: { "set-cookie": `sid=${j("s3ss", "ionvalue")}; Secure; HttpOnly` } }),
    ];
    for (const s of again) {
      const first = counted(s);
      const second = counted(first.value);
      expect(second.value, s).toBe(first.value);
      expect(second.redactions, s).toBe(0);
    }
    expect(counted(JSON.stringify({ msg: JSON.stringify({ url: "/cb?pwd=ab" }) })).value).toBe(`{"msg":"{\\"url\\":\\"/cb?pwd=${red(2)}\\"}"}`);
    expect(redactText(`password=x ${"ab12".repeat(8)}=1`)).toBe(`password=${red(1)} ${red(32)}=1`);
    // A Set-Cookie line keeps every attribute, and a logout line (an empty value) has nothing to redact.
    const sv = j("s3ss", "ionvalue");
    expect(redactText(`Set-Cookie: sid=${sv}; Secure; HttpOnly; SameSite=Lax`)).toBe(`Set-Cookie: sid=${red(sv.length)}; Secure; HttpOnly; SameSite=Lax`);
    expect(counted("Set-Cookie: sid=; Max-Age=0; Path=/").value).toBe("Set-Cookie: sid=; Max-Age=0; Path=/");
    expect(counted("Set-Cookie: sid=; Max-Age=0; Path=/").redactions).toBe(0);
    // The escape stays whole: a query value stops before the backslash of `\"`, a token after `\n` keeps the `n`, and a
    // token before `=>` leaves the separator.
    expect(redactText(JSON.stringify({ msg: JSON.stringify({ url: `/cb?pwd=${j("abcd", "ef")}` }) }))).toBe(`{"msg":"{\\"url\\":\\"/cb?pwd=${red(6)}\\"}"}`);
    const tok = j("A1b2C3d4E5", "f6G7h8I9j0K");
    expect(redactText(JSON.stringify({ msg: `line one\n${tok}` }))).toBe(`{"msg":"line one\\n${red(tok.length)}"}`);
    expect(redactText(`{${tok}=>1, ${tok}==}`)).toBe(`{${red(tok.length)}=>1, ${red(tok.length + 2)}}`);
  });

  it("strips a credential from a nested provider error dump", () => {
    const { value, redactions } = counted({
      error: { message: "boom", config: { headers: { Authorization: `Bearer ${SK}` }, url: `https://api.example.com/v1?api_key=${j("Q1w2E3r4", "T5y6U7i8")}` } },
    });
    assertNoLeak(value, [SK, j("Q1w2E3r4", "T5y6U7i8")]);
    expect(redactions).toBeGreaterThanOrEqual(2);
  });
});
