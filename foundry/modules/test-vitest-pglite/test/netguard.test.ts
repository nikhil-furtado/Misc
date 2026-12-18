import { spawnSync } from "node:child_process";
import dgram from "node:dgram";
import dns from "node:dns";
import { readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import net from "node:net";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterAll, afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  assertNoBlockedAttempts,
  cleanupTmp,
  installNetworkGuard,
  networkGuardInstalled,
  NetworkGuardError,
  SETUP_FILE,
  startFakeHttp,
  takeBlockedAttempts,
  tempDir,
  uninstallNetworkGuard,
} from "../src/server";

const MODULE_DIR = fileURLToPath(new URL("..", import.meta.url));

/** The error a socket to `host` ends with, or "timeout" after 3 s (only reachable when the guard is broken). */
function socketError(host: string, toLoopback = false): Promise<unknown> {
  return new Promise((resolve) => {
    // toLoopback resolves the name to 127.0.0.1 without asking DNS, so an allowed name never leaves the machine
    const lookup: net.LookupFunction = (_h, _o, cb) => cb(null, "127.0.0.1", 4);
    const s = net.connect({ host, port: 9, ...(toLoopback ? { lookup } : {}) });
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
    const allowed = await socketError("fake.internal.test", true);
    expect(allowed).not.toBeInstanceOf(NetworkGuardError);
    expect(takeBlockedAttempts()).toEqual([]);
  });

  it("[INV-test-vitest-pglite-2] a test that opens a non-localhost socket fails its run under the setup file, even when it swallows the error", { timeout: 60_000 }, () => {
    const out = tempDir("guard-run-");
    const config = join(out, "vitest.config.mjs");
    const report = join(out, "report.json");
    writeFileSync(
      config,
      `export default ${JSON.stringify({
        cacheDir: join(out, "cache"),
        test: { root: MODULE_DIR, include: ["test/fixtures/netguard/*.test.ts"], setupFiles: [SETUP_FILE], environment: "node", watch: false },
      })};\n`,
    );
    const cli = join(createRequire(import.meta.url).resolve("vitest/package.json"), "..", "vitest.mjs");
    const run = spawnSync(process.execPath, [cli, "run", "--config", config, "--reporter=json", "--outputFile", report], { cwd: out, encoding: "utf8", timeout: 55_000 });
    expect(run.status).toBe(1);
    const results = JSON.parse(readFileSync(report, "utf8")) as { numFailedTests: number; numPassedTests: number; testResults: { name: string; assertionResults: { status: string; failureMessages: string[] }[] }[] };
    expect(results.numFailedTests).toBe(1);
    expect(results.numPassedTests).toBe(1);
    const victim = results.testResults.find((r) => r.name.endsWith("victim.test.ts"));
    expect(victim?.assertionResults[0]?.status).toBe("failed");
    expect(victim?.assertionResults[0]?.failureMessages.join("\n")).toMatch(/network guard: 1 refused attempt\(s\): 192\.0\.2\.10 \(socket\)/);
  });
});
