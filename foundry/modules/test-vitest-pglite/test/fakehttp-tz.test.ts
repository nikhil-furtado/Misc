import { describe, expect, it } from "vitest";
import { readTestEnv, runWithTz, startFakeHttp, vitestBase, SETUP_FILE } from "../src/server";

describe("fake HTTP service", () => {
  it("[INV-test-vitest-pglite-11] binds 127.0.0.1 only, answers routes, records requests and 404s the rest", async () => {
    const fake = await startFakeHttp({
      "POST /items": async (req) => ({ got: (await req.json()) as unknown, auth: req.headers.get("authorization") === null ? "none" : "set" }),
      "/any": () => new Response("text", { status: 202, headers: { "x-fake": "1" } }),
      "GET /boom": () => {
        throw new Error("route failed");
      },
    });
    try {
      expect(fake.url).toMatch(/^http:\/\/127\.0\.0\.1:\d+$/);
      const post = await fetch(`${fake.url}/items?x=1`, { method: "POST", body: JSON.stringify({ a: 1 }), headers: { "content-type": "application/json" } });
      expect(await post.json()).toEqual({ got: { a: 1 }, auth: "none" });
      const any = await fetch(`${fake.url}/any`, { method: "DELETE" });
      expect([any.status, any.headers.get("x-fake"), await any.text()]).toEqual([202, "1", "text"]);
      expect((await fetch(`${fake.url}/missing`)).status).toBe(404);
      expect((await fetch(`${fake.url}/boom`)).status).toBe(500);
      expect((await fetch(`${fake.url}/items`, { method: "PUT", body: "x".repeat((1 << 20) + 1) })).status).toBe(413);
      expect(fake.requests.map((r) => `${r.method} ${r.path}`)).toEqual(["POST /items?x=1", "DELETE /any", "GET /missing", "GET /boom"]);
      expect(fake.requests[0]?.body).toBe('{"a":1}');
    } finally {
      await fake.close();
    }
    await expect(startFakeHttp({ "no-slash": () => 1 })).rejects.toThrow(/route key/);
  });
});

describe("time zones", () => {
  it("[INV-test-vitest-pglite-10] runWithTz runs the suite once per zone with local time following it, and restores TZ even when the suite throws", async () => {
    const before = process.env["TZ"];
    const seen: [string, number][] = [];
    await runWithTz(["UTC", "Asia/Kolkata"], (zone) => {
      seen.push([zone, new Date(Date.UTC(2026, 0, 1, 0, 0)).getHours()]);
    });
    expect(seen).toEqual([["UTC", 0], ["Asia/Kolkata", 5]]);
    expect(process.env["TZ"]).toBe(before);
    await expect(runWithTz(["Asia/Kolkata"], () => {
      throw new Error("suite failed");
    })).rejects.toThrow(/suite failed/);
    expect(process.env["TZ"]).toBe(before);
    await expect(runWithTz(["Mars/Olympus"], () => undefined)).rejects.toThrow(/not a time zone/);
  });
});

describe("vitest base config and test env", () => {
  it("registers the setup file, shuffles only on an integer seed and adds the coverage floor on request", () => {
    const plain = vitestBase({ env: {} });
    expect(plain.test.setupFiles).toEqual([SETUP_FILE]);
    expect(SETUP_FILE.endsWith("src/setup.ts")).toBe(true);
    expect(plain.test.sequence).toEqual({});
    expect("coverage" in plain.test).toBe(false);
    expect(plain.test.include).toEqual(["**/*.test.ts", "**/*.test.tsx"]);
    expect(plain.test.exclude).toEqual(expect.arrayContaining(["**/.foundry/**", "src/foundry/**/test/**", "**/fixtures/**"])); // module tests run in Foundry
    const shuffled = vitestBase({ env: { FOUNDRY_TEST_SHUFFLE: "7" }, include: ["test/**/*.test.ts"], coverage: ["src/**/*.ts"] });
    expect(shuffled.test.sequence).toEqual({ shuffle: { files: true, tests: true }, seed: 7 });
    expect(shuffled.test.include).toEqual(["test/**/*.test.ts"]);
    expect(shuffled.test.coverage?.thresholds.lines).toBe(80);
    expect(vitestBase({ env: { FOUNDRY_TEST_SHUFFLE: "yes" } }).test.sequence).toEqual({});
  });

  it("readTestEnv reads the five variables, blank means unset, and an unknown DB_MODE is an error", () => {
    expect(readTestEnv({})).toEqual({ dbMode: "pglite", pgUrl: undefined, requirePg: false, allowRemote: undefined, keepTmp: false });
    expect(readTestEnv({ DB_MODE: " postgres ", FOUNDRY_PG_URL: "postgres://u@/db?host=/tmp/s", FOUNDRY_REQUIRE_PG: "1", FOUNDRY_PG_ALLOW_REMOTE: "ci", FOUNDRY_KEEP_TMP: "1" })).toEqual({
      dbMode: "postgres",
      pgUrl: "postgres://u@/db?host=/tmp/s",
      requirePg: true,
      allowRemote: "ci",
      keepTmp: true,
    });
    expect(readTestEnv({ FOUNDRY_PG_URL: "  " }).pgUrl).toBeUndefined();
    expect(() => readTestEnv({ DB_MODE: "sqlite" })).toThrow(/DB_MODE/);
  });
});
