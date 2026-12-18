// The network guard: a test may reach this machine (loopback, a unix socket) and nothing else. It patches this
// process's TCP and TLS sockets (every HTTP client, fetch and WebSocket use them; a name must also resolve to
// loopback), fetch itself, UDP and DNS. Every refusal is recorded, so a swallowed one still fails the test
// (assertNoBlockedAttempts, run by the setup file). It records host and layer, never a URL: a URL can carry a token.
import dgram from "node:dgram";
import dns from "node:dns";
import net from "node:net";
import { syncBuiltinESMExports } from "node:module";
import { isLocalHost } from "./dbguard";

export type GuardLayer = "socket" | "fetch" | "udp" | "dns";

export interface BlockedAttempt {
  readonly host: string;
  readonly layer: GuardLayer;
}

export class NetworkGuardError extends Error {
  override readonly name = "NetworkGuardError";
  readonly code = "ERR_NETWORK_GUARD";
  readonly host: string;
  readonly layer: GuardLayer;
  constructor(host: string, layer: GuardLayer) {
    super(`network guard: a test tried to reach ${host} (${layer}); tests reach only this machine. Use startFakeHttp or a fake adapter.`);
    this.host = host;
    this.layer = layer;
  }
}

type Fn = (...args: unknown[]) => unknown;
type GuardState = { installed: boolean; allow: Set<string>; attempts: BlockedAttempt[]; originals: Map<string, Fn> };

const KEY = Symbol.for("foundry.test-world.netguard");
const g = globalThis as typeof globalThis & { [KEY]?: GuardState };
const state: GuardState = (g[KEY] ??= { installed: false, allow: new Set(), attempts: [], originals: new Map() });

function allowed(host: string): boolean {
  const h = host.trim().toLowerCase();
  return h === "" || isLocalHost(h) || state.allow.has(h);
}

function refuse(host: string, layer: GuardLayer): NetworkGuardError {
  state.attempts.push({ host, layer });
  return new NetworkGuardError(host, layer);
}

/** The host a Socket#connect call targets, or null for a unix socket path. */
function connectTarget(args: readonly unknown[]): string | null {
  let a0 = args[0];
  if (Array.isArray(a0)) a0 = a0[0]; // net.connect hands Socket#connect its normalised [options, callback]
  if (a0 !== null && typeof a0 === "object") {
    const o = a0 as { path?: unknown; host?: unknown };
    if (typeof o.path === "string" && o.path !== "") return null;
    return typeof o.host === "string" ? o.host : "localhost";
  }
  if (typeof a0 === "string" && !/^\d+$/.test(a0)) return null; // a path
  return typeof args[1] === "string" ? args[1] : "localhost";
}

function patch(target: object, name: string, key: string, make: (orig: Fn) => Fn): void {
  const orig = (target as Record<string, unknown>)[name];
  if (typeof orig !== "function") return;
  state.originals.set(key, orig as Fn);
  (target as Record<string, unknown>)[name] = make(orig as Fn);
}

/** Wrap a connect's lookup so a name that resolves to another machine (a custom lookup, DNS) is refused too. */
function guardLookup(o: Record<string, unknown>, host: string): Record<string, unknown> {
  if (state.allow.has(host.trim().toLowerCase()) || net.isIP(host) !== 0) return o;
  const inner = (typeof o["lookup"] === "function" ? o["lookup"] : dns.lookup) as Fn;
  const lookup = (h: unknown, opts: unknown, cb: (e: Error | null, ...r: unknown[]) => void): unknown =>
    inner(h, opts, (e: Error | null, address: unknown, family: unknown) => {
      const list: unknown[] = Array.isArray(address) ? address.map((a: { address?: unknown }) => a.address) : [address];
      const bad = e === null ? list.find((a) => typeof a !== "string" || !isLocalHost(a)) : undefined;
      if (bad !== undefined) cb(refuse(typeof bad === "string" ? bad : "a lookup answer that is not an address", "socket"));
      else cb(e, address, family);
    });
  return { ...o, lookup };
}

// lookup and lookupService read /etc/hosts first, so local names pass; every resolve* and reverse asks a DNS server.
const DNS_NAMES = ["lookup", "lookupService", "reverse", "resolve", "resolve4", "resolve6", "resolveAny", "resolveCaa", "resolveCname", "resolveMx", "resolveNaptr", "resolveNs", "resolvePtr", "resolveSoa", "resolveSrv", "resolveTxt"];
const DNS_TARGETS: [string, object, boolean][] = [["dns", dns, false], ["dns.promises", dns.promises, true], ["dns.Resolver", dns.Resolver.prototype, false], ["dns.promises.Resolver", dns.promises.Resolver.prototype, true]];

/**
 * Install the guard in this process (idempotent). `allowHosts` adds exact host names a test may reach on purpose.
 * Worker threads, child processes, native libraries and raw file descriptors are outside it.
 */
export function installNetworkGuard(opts: { allowHosts?: readonly string[] } = {}): void {
  for (const h of opts.allowHosts ?? []) state.allow.add(h.trim().toLowerCase());
  if (state.installed) return;
  state.installed = true;

  patch(net.Socket.prototype, "connect", "net.connect", (orig) =>
    function (this: net.Socket, ...args: unknown[]) {
      const host = connectTarget(args);
      if (host !== null && !allowed(host)) {
        const err = refuse(host, "socket");
        process.nextTick(() => this.destroy(err));
        return this;
      }
      const a0 = args[0];
      // net.connect hands over a normalised [options, cb] array: replace its element in place, never the array
      if (host !== null && Array.isArray(a0) && a0[0] !== null && typeof a0[0] === "object") a0[0] = guardLookup(a0[0] as Record<string, unknown>, host);
      else if (host !== null && a0 !== null && typeof a0 === "object" && !Array.isArray(a0)) args[0] = guardLookup(a0 as Record<string, unknown>, host);
      return orig.apply(this, args);
    },
  );

  const udp = (orig: Fn, addrAt: (args: unknown[]) => unknown) =>
    function (this: dgram.Socket, ...args: unknown[]) {
      const addr = addrAt(args);
      if (typeof addr === "string" && !allowed(addr)) throw refuse(addr, "udp");
      return orig.apply(this, args);
    };
  patch(dgram.Socket.prototype, "send", "dgram.send", (orig) => udp(orig, (a) => [...a].reverse().find((x) => typeof x === "string")));
  patch(dgram.Socket.prototype, "connect", "dgram.connect", (orig) => udp(orig, (a) => a[1]));

  for (const [label, target, promised] of DNS_TARGETS) {
    for (const name of DNS_NAMES) {
      patch(target, name, `${label}.${name}`, (orig) =>
        function (this: unknown, ...args: unknown[]) {
          const host = typeof args[0] === "string" ? args[0] : "";
          const ok = name.startsWith("lookup") ? allowed(host) : state.allow.has(host.trim().toLowerCase());
          if (ok) return orig.apply(this, args);
          const err = refuse(host, "dns");
          if (promised) return Promise.reject(err);
          const cb = [...args].reverse().find((x) => typeof x === "function") as ((e: Error) => void) | undefined;
          if (cb) process.nextTick(() => cb(err));
          return undefined;
        },
      );
    }
  }

  patch(globalThis, "fetch", "fetch", (orig) =>
    function (this: unknown, ...args: unknown[]) {
      const input = args[0];
      let url: URL | null;
      try {
        url = new URL(input instanceof Request ? input.url : String(input));
      } catch {
        url = null; // let fetch raise its own error for an unreadable URL
      }
      if (url !== null && /^(?:https?|wss?):$/.test(url.protocol) && !allowed(url.hostname)) return Promise.reject(refuse(url.hostname, "fetch"));
      return orig.apply(this, args);
    },
  );
  syncBuiltinESMExports();
}

/** Remove the guard and its allow-list (for the guard's own tests). Recorded attempts are kept until taken. */
export function uninstallNetworkGuard(): void {
  if (!state.installed) return;
  const back = (target: object, name: string, key: string): void => {
    const orig = state.originals.get(key);
    if (orig) (target as Record<string, unknown>)[name] = orig;
  };
  back(net.Socket.prototype, "connect", "net.connect");
  back(dgram.Socket.prototype, "send", "dgram.send");
  back(dgram.Socket.prototype, "connect", "dgram.connect");
  for (const [label, target] of DNS_TARGETS) for (const name of DNS_NAMES) back(target, name, `${label}.${name}`);
  back(globalThis, "fetch", "fetch");
  state.originals.clear();
  state.allow.clear();
  state.installed = false;
  syncBuiltinESMExports();
}

/** Whether the guard is active in this process. */
export function networkGuardInstalled(): boolean {
  return state.installed;
}

/** Return and forget the attempts refused so far. */
export function takeBlockedAttempts(): BlockedAttempt[] {
  return state.attempts.splice(0, state.attempts.length);
}

/** Throw if any attempt was refused since the last check, even one whose error the code under test swallowed. */
export function assertNoBlockedAttempts(): void {
  const seen = takeBlockedAttempts();
  const first = seen[0];
  if (first === undefined) return;
  const err = new NetworkGuardError(first.host, first.layer);
  err.message = `network guard: ${seen.length} refused attempt(s): ${seen.map((a) => `${a.host} (${a.layer})`).join(", ")}; a swallowed refusal is not a pass`;
  throw err;
}
