// The Redis leg: a throwaway system redis-server on a unix socket (no TCP port), the shared driver contract against
// it, then the outage: the server is stopped and the cache must keep answering from the loader.
import { spawn, type ChildProcess } from "node:child_process";
import { existsSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { defineCache, redisCacheDriver, type CacheDriver, type RedisLike } from "../src/index";
import { cacheDriverContract } from "./port-contract";

const SERVER = ["/usr/bin/redis-server", "/usr/local/bin/redis-server"].find((p) => existsSync(p));
const skip = SERVER === undefined ? "redis-server is not installed on this machine" : undefined;

type Client = RedisLike & { disconnect(): void; ping(): Promise<string>; connect(): Promise<void> };
interface Running {
  client: Client;
  /** Kills the server and leaves the client connected-and-failing, as in a real outage. */
  crash(): Promise<void>;
  stop(): Promise<void>;
}
const started: Running[] = [];

async function waitFor(check: () => Promise<boolean>, ms: number): Promise<void> {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    if (await check().catch(() => false)) return;
    await new Promise((r) => setTimeout(r, 25));
  }
  throw new Error("redis-server did not come up");
}

/** A throwaway server in its own temp dir, on a unix socket; stop() ends it and removes the dir. */
async function startRedis(): Promise<Running> {
  const dir = mkdtempSync(join(tmpdir(), "foundry-redis-"));
  const socket = join(dir, "redis.sock");
  const server: ChildProcess = spawn(SERVER ?? "redis-server", ["--port", "0", "--unixsocket", socket, "--unixsocketperm", "700", "--save", "", "--appendonly", "no", "--dir", dir], { stdio: "ignore" });
  const exited = new Promise<void>((r) => server.once("exit", () => r()));
  const { Redis } = await import("ioredis");
  await waitFor(() => Promise.resolve(existsSync(socket)), 5000);
  const client = new Redis({ path: socket, enableOfflineQueue: false, maxRetriesPerRequest: 0, retryStrategy: () => null, lazyConnect: true }) as unknown as Client;
  await client.connect();
  await waitFor(async () => (await client.ping()) === "PONG", 5000);
  let stopped = false;
  const running: Running = {
    client,
    async crash() {
      if (server.exitCode === null) server.kill("SIGKILL");
      await exited;
    },
    async stop() {
      if (stopped) return;
      stopped = true;
      if (server.exitCode === null) server.kill("SIGTERM");
      await exited;
      client.disconnect();
      rmSync(dir, { recursive: true, force: true });
    },
  };
  started.push(running);
  return running;
}

let shared: Running | undefined;
beforeAll(async () => {
  if (SERVER) shared = await startRedis();
}, 20_000);
afterAll(async () => {
  for (const r of started) await r.stop();
});

const driver = (): CacheDriver => {
  if (!shared) throw new Error("no redis server");
  return redisCacheDriver(shared.client);
};

cacheDriverContract("redis (system redis-server)", driver, skip === undefined ? {} : { skip });

describe.skipIf(skip !== undefined)(`redis cache${skip ? ` (skipped: ${skip})` : ""}`, () => {
  it("expires by TTL in Redis and shares entries between two cache instances", async () => {
    const one = defineCache<{ n: number }>({ name: "shared", ttlMs: 150, driver: driver() });
    const two = defineCache<{ n: number }>({ name: "shared", ttlMs: 150, driver: driver() });
    expect(await one.getOrLoad("k", () => Promise.resolve({ n: 1 }))).toEqual({ n: 1 });
    expect(await two.get("k")).toEqual({ n: 1 });
    await new Promise((r) => setTimeout(r, 400));
    expect(await two.get("k")).toBeUndefined();
  });

  it("[INV-core-ids-utils-7] Redis down: getOrLoad returns the loader's result and get is a miss", async () => {
    const own = await startRedis(); // its own server, so stopping it cannot disturb the other tests in any order
    const cache = defineCache<string>({ name: "outage", ttlMs: 60_000, driver: redisCacheDriver(own.client), driverTimeoutMs: 500 });
    expect(await cache.getOrLoad("k", () => Promise.resolve("before"))).toBe("before");
    expect(await cache.get("k")).toBe("before");
    await own.crash();
    expect(await cache.getOrLoad("k", () => Promise.resolve("during outage"))).toBe("during outage");
    expect(await cache.get("k")).toBeUndefined();
    expect(cache.stats()["fail-open"]).toBeGreaterThanOrEqual(2);
  });
});
