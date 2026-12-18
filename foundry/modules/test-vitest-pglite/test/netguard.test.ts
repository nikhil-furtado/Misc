import { spawnSync } from "node:child_process";
import dgram from "node:dgram";
import dns from "node:dns";
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import http from "node:http";
import { createRequire } from "node:module";
import net from "node:net";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";
import {
  assertNoBlockedAttempts,
  cleanupTmp,
  installNetworkGuard,
  networkGuardInstalled,
  NetworkGuardError,
  startFakeHttp,
  takeBlockedAttempts,
  tempDir,
  uninstallNetworkGuard,
} from "../src/server";

const MODULE_DIR = fileURLToPath(new URL("..", import.meta.url));
const toLoopback: net.LookupFunction = (_h, _o, cb) => cb(null, "127.0.0.1", 4); // never asks DNS
const toTestNet = ((_h: string, o: { all?: boolean }, cb: (e: Error | null, a: unknown, f?: number) => void) =>
  o.all ? cb(null, [{ address: "192.0.2.40", family: 4 }]) : cb(null, "192.0.2.40", 4)) as unknown as net.LookupFunction;

/** The error a socket to `host` ends with, or "timeout" after 3 s (only reachable when the guard is broken). */
function socketError(host: string, lookup?: net.LookupFunction): Promise<unknown> {
  return new Promise((resolve) => {
    const s = net.connect({ host, port: 9, ...(lookup ? { lookup } : {}) });
    const t = setTimeout(() => {
      s.destroy();
      resolve("timeout");
    }, 3000);
    s.on("error", (e) => {
      clearTimeout(t);
      resolve(e);
    });
    s.on("connect", () => {
      clearTimeout(t);
      s.destroy();
      resolve("connected");
    });
  });
}

afterAll(() => {
  cleanupTmp();
});

describe("network guard", () => {
  let wasInstalled = false;
  beforeEach(() => {
    wasInstalled = networkGuardInstalled();
    if (wasInstalled) uninstallNetworkGuard();
    installNetworkGuard();
    takeBlockedAttempts();
  });
  afterEach(() => {
    takeBlockedAttempts();
    uninstallNetworkGuard();
    if (wasInstalled) installNetworkGuard();
  });

  it("[INV-test-vitest-pglite-2] a socket or fetch to another machine fails with the network-guard error and is recorded", async () => {
    const err = await socketError("192.0.2.1");
    expect(err).toBeInstanceOf(NetworkGuardError);
    expect((err as NetworkGuardError).code).toBe("ERR_NETWORK_GUARD");
    await expect(fetch("http://service.example.invalid/v1/items?token=abc")).rejects.toThrow(NetworkGuardError);
    await expect(fetch(new Request("https://203.0.113.5/"))).rejects.toThrow(/network guard/);
    const seen = takeBlockedAttempts();
    expect(seen).toEqual([
      { host: "192.0.2.1", layer: "socket" },
      { host: "service.example.invalid", layer: "fetch" },
      { host: "203.0.113.5", layer: "fetch" },
    ]);
    expect(JSON.stringify(seen)).not.toContain("token");
  });

  it("[INV-test-vitest-pglite-2] a swallowed refusal still fails: assertNoBlockedAttempts throws until the attempts are taken", async () => {
    await fetch("http://other.example.invalid/").catch(() => undefined);
    expect(() => assertNoBlockedAttempts()).toThrow(/1 refused attempt\(s\): other\.example\.invalid \(fetch\); a swallowed refusal is not a pass/);
    expect(() => assertNoBlockedAttempts()).not.toThrow();
  });

  it("[INV-test-vitest-pglite-2] UDP and DNS lookups of other machines are refused; localhost stays reachable", async () => {
    const sock = dgram.createSocket("udp4");
    try {
      expect(() => sock.send("x", 53, "198.51.100.7")).toThrow(NetworkGuardError);
      expect(() => sock.connect(53, "198.51.100.8")).toThrow(NetworkGuardError);
    } finally {
      sock.close();
    }
    await expect(dns.promises.lookup("name.example.invalid")).rejects.toThrow(NetworkGuardError);
    const cbErr = await new Promise<Error | null>((resolve) => dns.lookup("name2.example.invalid", (e) => resolve(e)));
    expect(cbErr).toBeInstanceOf(NetworkGuardError);
    const local = await dns.promises.lookup("localhost");
    expect(["127.0.0.1", "::1"]).toContain(local.address);
    expect(takeBlockedAttempts().map((a) => a.layer)).toEqual(["udp", "udp", "dns", "dns"]);
  });

  it("loopback HTTP, unix sockets and explicitly allowed names pass", async () => {
    const fake = await startFakeHttp({ "GET /ping": () => ({ pong: true }) });
    try {
      expect(await (await fetch(`${fake.url}/ping`)).json()).toEqual({ pong: true });
      expect(await (await fetch(fake.url.replace("127.0.0.1", "localhost") + "/ping")).json()).toEqual({ pong: true });
    } finally {
      await fake.close();
    }
    const dir = tempDir("guard-");
    const server = net.createServer((c) => c.end("hi"));
    await new Promise<void>((r) => server.listen(join(dir, "s.sock"), r));
    const reply = await new Promise<string>((resolve, reject) => {
      const c = net.connect(join(dir, "s.sock"));
      c.on("data", (d) => resolve(String(d)));
      c.on("error", reject);
    });
    await new Promise<void>((r) => server.close(() => r()));
    expect(reply).toBe("hi");
    installNetworkGuard({ allowHosts: ["Fake.Internal.Test"] });
    const allowed = await socketError("fake.internal.test", toLoopback);
    expect(allowed).not.toBeInstanceOf(NetworkGuardError);
    expect(takeBlockedAttempts()).toEqual([]);
  });

  it("[INV-test-vitest-pglite-2] every DNS entry point is refused: resolver instances, resolve*, reverse and lookupService", async () => {
    const servers = dns.getServers();
    dns.setServers(["192.0.2.53"]); // were a patch missing, the query would go to a TEST-NET address only
    try {
      const r = new dns.Resolver({ timeout: 200, tries: 1 });
      const pr = new dns.promises.Resolver({ timeout: 200, tries: 1 });
      r.setServers(["192.0.2.53"]);
      pr.setServers(["192.0.2.53"]);
      const cb = (call: (done: (e: Error | null) => void) => void): Promise<Error | null> => new Promise((resolve) => call((e) => resolve(e)));
      const caught = (p: Promise<unknown>): Promise<unknown> => p.then(() => null, (e: unknown) => e);
      const errors = [
        await cb((d) => r.resolve4("name.example.invalid", d)),
        await cb((d) => r.reverse("192.0.2.1", d)),
        await cb((d) => dns.reverse("192.0.2.1", d)),
        await cb((d) => dns.resolveSoa("example.invalid", d)),
        await cb((d) => dns.lookupService("192.0.2.1", 80, d)),
        await caught(pr.resolveSoa("example.invalid")),
        await caught(dns.promises.resolvePtr("example.invalid")),
        await caught(dns.promises.resolve4("localhost")), // resolve* asks a DNS server even for localhost
      ];
      for (const e of errors) expect(e).toBeInstanceOf(NetworkGuardError);
      expect(takeBlockedAttempts().map((a) => a.layer)).toEqual(Array(8).fill("dns"));
    } finally {
      dns.setServers(servers);
    }
  });

  it("[INV-test-vitest-pglite-2] a name that resolves to another machine is refused (a custom lookup, net or http), and *.localhost is not loopback", async () => {
    expect(await socketError("localhost", toTestNet)).toBeInstanceOf(NetworkGuardError);
    const viaHttp = await new Promise<unknown>((resolve) => {
      const req = http.get({ host: "localhost", port: 9, lookup: toTestNet, timeout: 3000 }, () => resolve("answered"));
      req.on("error", resolve);
      req.on("timeout", () => req.destroy());
    });
    expect(viaHttp).toBeInstanceOf(NetworkGuardError);
    expect(await socketError("api.localhost")).toBeInstanceOf(NetworkGuardError);
    await expect(dns.promises.lookup("api.localhost")).rejects.toThrow(NetworkGuardError);
    expect(takeBlockedAttempts().map((a) => `${a.host} ${a.layer}`)).toEqual(["192.0.2.40 socket", "192.0.2.40 socket", "api.localhost socket", "api.localhost dns"]);
  });
});

/** The first ts block of AGENT.md's Wire section: the vitest.config.ts an app writes. */
function wiredConfig(): string {
  const md = readFileSync(join(MODULE_DIR, "AGENT.md"), "utf8");
  const block = /```ts\n([\s\S]*?)```/.exec(md.slice(md.indexOf("## Wire")))?.[1];
  if (block === undefined) throw new Error("AGENT.md has no Wire config block");
  return block;
}

interface JsonReport {
  numFailedTests: number;
  numPassedTests: number;
  testResults: { name: string; status: string; message: string; assertionResults: { status: string; failureMessages: string[] }[] }[];
}

// A child marks itself so a config that loses its include can never make this file spawn itself again.
describe.skipIf(process.env["TVP_WIRE_CHILD"] === "1")("the AGENT.md wiring, run in a child Vitest", () => {
  let status: number | null = null;
  let report: JsonReport;
  let out = "";
  const file = (name: string): JsonReport["testResults"][number] | undefined => report.testResults.find((r) => r.name.endsWith(`/${name}`));
  beforeAll(() => {
    // An app root laid out as Foundry lays it out: the module under src/foundry, its config text taken from AGENT.md.
    const app = tempDir("wire-app-");
    out = join(app, "out");
    for (const d of ["src/foundry", "node_modules", "test", "out"]) mkdirSync(join(app, d), { recursive: true });
    symlinkSync(MODULE_DIR, join(app, "src/foundry/test-vitest-pglite"));
    symlinkSync(dirname(createRequire(import.meta.url).resolve("vitest/package.json")), join(app, "node_modules/vitest"));
    writeFileSync(join(app, "vitest.config.ts"), wiredConfig());
    const fixtures = join(MODULE_DIR, "test/fixtures/netguard");
    for (const f of readdirSync(fixtures)) copyFileSync(join(fixtures, f), join(app, "test", f));
    writeFileSync(join(app, "stray.test.ts"), `import { it } from "vitest";\nit("is outside the include", () => {\n  throw new Error("ran");\n});\n`);
    const cli = join(createRequire(import.meta.url).resolve("vitest/package.json"), "..", "vitest.mjs");
    const env = { ...process.env, TVP_OUT: out, TVP_WIRE_CHILD: "1", FOUNDRY_KEEP_TMP: "", FOUNDRY_TEST_SHUFFLE: "" };
    const run = spawnSync(process.execPath, [cli, "run", "--reporter=json", "--outputFile", join(out, "report.json")], { cwd: app, env, encoding: "utf8", timeout: 80_000 });
    status = run.status;
    if (!existsSync(join(out, "report.json"))) throw new Error(`the child Vitest wrote no report (status ${String(run.status)}): ${`${run.stdout}${run.stderr}`.slice(-800)}`);
    report = JSON.parse(readFileSync(join(out, "report.json"), "utf8")) as JsonReport;
  }, 90_000);

  it("[INV-test-vitest-pglite-2] a test that opens a non-localhost socket fails its run under the setup file, even when it swallows the error", () => {
    expect(status).toBe(1);
    expect(report.testResults.map((r) => r.name.split("/").pop()).sort()).toEqual(["clean.test.ts", "keep.test.ts", "late.test.ts", "victim.test.ts"]); // the include holds
    expect([report.numFailedTests, report.numPassedTests]).toEqual([2, 2]);
    expect(file("victim.test.ts")?.assertionResults[0]?.failureMessages.join("\n")).toMatch(/network guard: 1 refused attempt\(s\): 192\.0\.2\.10 \(socket\)/);
    expect([file("late.test.ts")?.status, file("late.test.ts")?.message]).toEqual(["failed", expect.stringMatching(/192\.0\.2\.11 \(socket\)/)]);
  });

  it("[INV-test-vitest-pglite-4] under the setup file a failing test file keeps its temp folder and a passing one removes it", () => {
    const kept = readFileSync(join(out, "keep.txt"), "utf8");
    try {
      expect(existsSync(kept)).toBe(true);
      expect(existsSync(readFileSync(join(out, "clean.txt"), "utf8"))).toBe(false);
    } finally {
      rmSync(kept, { recursive: true, force: true });
    }
  });
});
