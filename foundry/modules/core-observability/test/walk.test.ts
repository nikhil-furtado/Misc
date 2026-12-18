import { runInNewContext } from "node:vm";
import { describe, expect, it } from "vitest";
import { assertNoLeak, createRedactor, redactDeep } from "../src/index";

const j = (...p: string[]): string => p.join("");
const SK = j("sk-", "proj-", "Zx9Qw8Er7Ty6Ui5O");
const TOKEN = j("Zx9Qw8", "Er7Ty6Ui5Op4As3Df2");

describe("the structural walk", () => {
  it("[INV-core-observability-5] an Error's message, stack, own properties and its whole cause chain are walked, AggregateError members too", () => {
    const root = new Error(`socket closed after Bearer ${SK}`);
    const mid = new Error("request failed", { cause: root });
    const agg = new AggregateError([new Error(`retry 1 with ${TOKEN}`)], "all retries failed");
    const top = Object.assign(new Error("wrapped", { cause: mid }), { config: { secretKey: "abc12345" }, agg });
    const out = redactDeep(top) as { cause: { cause: { message: string; name: string } } };
    assertNoLeak(out, [SK, TOKEN, "abc12345"]);
    expect(out.cause.cause.name).toBe("Error");
    expect(out.cause.cause.message).toContain("socket closed after Bearer [redacted:");
    expect(JSON.stringify(out)).toContain("all retries failed");
  });

  it("[INV-core-observability-5] Map entries and Set members are walked; a Map key that names a credential forces its value", () => {
    const m = new Map<unknown, unknown>([["password", "plain-pass"], ["note", `see ${TOKEN}`], [42, "answer"]]);
    const out = redactDeep({ m, s: new Set([TOKEN, "ok"]) });
    expect(out).toEqual({ m: { password: "[redacted:10chars]", note: `see [redacted:${TOKEN.length}chars]`, "42": "answer" }, s: [`[redacted:${TOKEN.length}chars]`, "ok"] });
  });

  it("[INV-core-observability-5] a cycle becomes [circular] without throwing; a shared but acyclic reference is walked twice, not mislabelled", () => {
    const node: Record<string, unknown> = { token: TOKEN };
    node["self"] = node;
    const shared = { label: "same" };
    const out = redactDeep({ node, a: shared, b: shared }) as { node: { self: string }; a: unknown; b: unknown };
    expect(out.node.self).toBe("[circular]");
    expect(out.a).toEqual({ label: "same" });
    expect(out.b).toEqual({ label: "same" });
    assertNoLeak(out, [TOKEN]);
  });

  it("[INV-core-observability-4] everything beneath a credential name is a credential; a *_key data field is not, and its subtree stays readable", () => {
    expect(redactDeep({ credentials: { primary: "abcd1234", note: "rotate in June" } })).toEqual({ credentials: { primary: "[redacted:8chars]", note: "[redacted:14chars]" } });
    expect(redactDeep({ model_key: { provider: "p", label: "Wide 4:5", unit_cost_minor: 240 } })).toEqual({ model_key: { provider: "p", label: "Wide 4:5", unit_cost_minor: 240 } });
    // Camel-split stems and run-together qualifier + key are credential names too; a value of no known shape goes.
    const phrase = j("blue monkey ", "river");
    const names = ["passPhrase", "passCode", "PassWord", "pass_phrase", "sessId", "authkey", "AUTHKEY", "masterkey", "encryptionkey", "ENCRYPTIONKEY",
      "clientkey", "refreshkey", "rootkey", "hmackey", "webhookkey", "licensekey", "datakey", "kekkey", "hmacsig",
      // An abbreviation followed by rotation or environment suffixes, and qualified plural tokens.
      "DB_PASS_OLD", "MYSQL_PWD_2", "SMTP_PASS_PROD", "dbPwd2", "dbPass2", "pwdHash", "SESSION_SID_V2", "access_tokens", "refreshTokens", "id_tokens",
      // The same run together, whatever the case (an unquoted SQL column comes back lower-cased).
      "pwdhash", "PWDHASH", "dbpwd2", "DBPWD2", "dbpass", "DBPASS", "mysqlpwd", "MYSQLPWD", "smtppass", "sessionsid", "keystorepwd", "DB_PW", "db_pswd", "user_pword"];
    const out = redactDeep(Object.fromEntries(names.map((n) => [n, phrase]))) as Record<string, unknown>;
    for (const n of names) expect(out[n], n).toBe(`[redacted:${phrase.length}chars]`);
    for (const n of ["secretary_id", "monkey", "keyboard_layout", "turnkey_mode", "passenger_count", "pass_count", "pass_rate", "boarding_pass_id", "pwd_policy",
      "max_tokens", "input_tokens", "total_tokens", "compass", "bypass", "passenger", "passport", "pwdpolicy", "ssid"]) expect(redactDeep({ [n]: "kept" }), n).toEqual({ [n]: "kept" });
  });

  it("a real key under an innocent name is still caught by its shape", () => {
    const out = createRedactor().counted({ key: SK });
    expect(out.redactions).toBe(1);
    expect(JSON.stringify(out.value)).not.toContain("Zx9Qw8");
  });

  it("two different values of equal length under a data key stay distinguishable (audit diffs keep the change)", () => {
    expect(redactDeep({ craft_key: "wide-crop" })).not.toEqual(redactDeep({ craft_key: "tall-crop" }));
  });

  it("a getter that throws costs only its own entry; a revoked proxy, functions, symbols, bigint, dates, binary and non-finite numbers do not throw", () => {
    const hostile = Object.defineProperty({}, "boom", { enumerable: true, get() { throw new Error("no"); } });
    const { proxy, revoke } = Proxy.revocable({}, {});
    revoke();
    const out = redactDeep({ hostile, proxy, f: () => 1, sym: Symbol("x"), big: 10n, at: new Date(0), bad: new Date(Number.NaN), bin: new Uint8Array(3), n: Number.NaN, u: undefined });
    expect(out).toEqual({ hostile: { boom: "[unreadable]" }, proxy: "[unreadable]", f: "[function]", sym: "[symbol]", big: "10", at: "1970-01-01T00:00:00.000Z", bad: "[invalid date]", bin: "[binary:3bytes]", n: "NaN", u: null });
  });

  it("[INV-core-observability-1] a boxed String, Number or Boolean is walked as its primitive, even with its prototype changed", () => {
    const boxed = new String(TOKEN);
    const bare = Object.setPrototypeOf(new String(TOKEN), null) as object;
    const out = createRedactor().counted({ v: boxed, w: bare, n: new Number(7), b: new Boolean(false), password: new String("short") });
    expect(out.value).toEqual({ v: `[redacted:${TOKEN.length}chars]`, w: `[redacted:${TOKEN.length}chars]`, n: 7, b: false, password: "[redacted:5chars]" });
    assertNoLeak(out.value, [TOKEN]);
  });

  it("work and output are bounded per record: getters past maxEntries never run, Sets and Maps are read lazily, total characters are capped", () => {
    let reads = 0;
    const many: Record<string, unknown> = {};
    for (let i = 0; i < 50; i++) Object.defineProperty(many, `k${i}`, { enumerable: true, get: () => { reads += 1; return i; } });
    createRedactor({ maxEntries: 5 }).deep(many);
    expect(reads).toBe(5);
    const big = new Set(Array.from({ length: 10 }, (_, i) => i));
    expect(createRedactor({ maxEntries: 3 }).deep(big)).toEqual([0, 1, 2, "[7 more]"]);
    // A Set is read lazily: past maxEntries no further member is pulled from its iterator.
    let pulled = 0;
    const counting = new Set(Array.from({ length: 1000 }, (_, i) => i));
    const members = counting.values.bind(counting);
    Object.defineProperty(counting, Symbol.iterator, { value: function* () { for (const v of members()) { pulled += 1; yield v; } } });
    expect(createRedactor({ maxEntries: 3 }).deep(counting)).toEqual([0, 1, 2, "[997 more]"]);
    expect(pulled).toBeLessThanOrEqual(4);
    expect(createRedactor({ maxEntries: 2 }).deep(new Map([["a", 1], ["b", 2], ["c", 3]]))).toEqual({ a: 1, b: 2, "[more]": "1 more" });
    const out = createRedactor({ maxChars: 100 }).deep(Array.from({ length: 10 }, () => "x".repeat(40))) as string[];
    expect(out.filter((x) => x === "[budget]").length).toBeGreaterThan(5);
    expect(JSON.stringify(out).length).toBeLessThan(400);
  });

  it("a '__proto__' key keeps its entry, and an Error from another realm is flattened as an Error with its cause chain", () => {
    const parsed = JSON.parse('{"__proto__": {"note": "kept"}, "password": "abcdefgh"}') as unknown;
    expect(JSON.stringify(redactDeep(parsed))).toBe('{"__proto__":{"note":"kept"},"password":"[redacted:8chars]"}');
    const foreign = runInNewContext("const e = new TypeError('outer'); e.cause = new Error('inner'); e.code = 'E_X'; e") as Error;
    expect(foreign instanceof Error).toBe(false);
    expect(createRedactor({ errors: "summary" }).deep(foreign)).toEqual({ name: "TypeError", code: "E_X", cause: { name: "Error" } });
    expect(redactDeep(foreign)).toMatchObject({ name: "TypeError", message: "outer", cause: { message: "inner" } });
  });

  it("a URL object is walked through its toJSON, so a credential in its query is caught", () => {
    expect(redactDeep({ u: new URL(`https://h.test/cb?access_token=${TOKEN}`) })).toEqual({ u: `https://h.test/cb?access_token=[redacted:${TOKEN.length}chars]` });
  });

  it("depth, width and total work are bounded", () => {
    let deep: unknown = "leaf";
    for (let i = 0; i < 50; i++) deep = { d: deep };
    expect(JSON.stringify(redactDeep(deep))).toContain("[depth-limit]");
    const wide = createRedactor({ maxEntries: 3 }).deep({ list: [1, 2, 3, 4, 5], obj: { a: 1, b: 2, c: 3, d: 4 } });
    expect(wide).toEqual({ list: [1, 2, 3, "[2 more]"], obj: { a: 1, b: 2, c: 3, "[more]": "1 more" } });
    const budget = createRedactor({ maxNodes: 10 }).deep(Array.from({ length: 50 }, (_, i) => i));
    expect((budget as unknown[]).filter((x) => x === "[budget]").length).toBeGreaterThan(0);
  });

  it("[INV-core-observability-8] a long string is redacted before it is cut, so a secret straddling the cut never leaves a recognisable half", () => {
    const r = createRedactor({ maxStringLength: 40 });
    const secret = j("Zx9Qw8Er7Ty6", "Ui5Op4As3Df2Gh1Jk0Lz");
    const out = r.text(`${"x ".repeat(15)}${secret} tail`);
    expect(out).not.toContain(secret.slice(0, 8));
    expect(out).toMatch(/\.\.\.\[truncated:\d+chars\]$/);
    expect(out).not.toMatch(/\[redacted:[^\]]*\.\.\./); // a placeholder is never cut in half
  });

  it("errors in summary mode keep name, code, status, reason and reference, never the message, and stack frames without the message line", () => {
    const e = Object.assign(new Error(`db said password=${j("hunt", "er2xyz")}`), { code: "ECONNRESET", reference: "ab12cd34", body: { card: "4111" } });
    const r = createRedactor({ errors: "summary", stacks: true });
    const out = r.deep(e) as Record<string, unknown>;
    expect(out["name"]).toBe("Error");
    expect(out["code"]).toBe("ECONNRESET");
    expect(out["reference"]).toBe("ab12cd34");
    expect(out["message"]).toBeUndefined();
    expect(out["body"]).toBeUndefined();
    expect(String(out["stack"])).not.toContain("db said");
    expect(String(out["stack"])).toMatch(/^\s+at /);
    expect(createRedactor({ errors: "summary" }).deep(new Error("x", { cause: "a string cause with a secret" }))).toEqual({ name: "Error", cause: "string" });
  });
});
