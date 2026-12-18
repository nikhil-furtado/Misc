// Network guard for runtime checks: a preload (`node --require <this file>`, or in NODE_OPTIONS so every Node child
// and Vitest worker loads it) that refuses any socket to another machine. Loopback (127.0.0.0/8, ::1, localhost) and
// unix sockets are allowed. A refused attempt throws (or fails the callback) AND is appended to the report file named
// by FOUNDRY_NO_NETWORK_REPORT, so a test that swallows the error still fails the check. The report holds host, port
// and the API used, never a URL (a URL can carry a token). Synchronous on purpose: no top-level await, so `--require`
// can load it.
import dgram from "node:dgram";
import dns from "node:dns";
import net from "node:net";
import { appendFileSync } from "node:fs";

const REPORT = process.env.FOUNDRY_NO_NETWORK_REPORT;
const INSTALLED = Symbol.for("foundry.no-network");

/** Is host a loopback address or the name localhost? Anything else (any other name, 0.0.0.0, a LAN address) is not. */
export function isLoopback(host) {
  const h = String(host ?? "").trim().toLowerCase().replace(/^\[|\]$/g, "");
  if (h === "localhost" || h === "::1" || h === "0:0:0:0:0:0:0:1") return true;
  const v4 = /^(?:::ffff:)?(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(h);
  return Boolean(v4) && v4[1] === "127" && v4.slice(1).every((o) => Number(o) <= 255);
}

export class NetworkRefused extends Error {
  constructor(host, port, via) {
    super(`network refused by the verify guard: ${via} to ${String(host).slice(0, 80)}:${port ?? "?"} (only loopback and unix sockets)`);
    this.name = "NetworkRefused";
    this.code = "EFOUNDRYNONET";
  }
}

function refuse(host, port, via) {
  if (REPORT) {
    try { appendFileSync(REPORT, `${JSON.stringify({ host: String(host).slice(0, 120), port: port ?? null, via, pid: process.pid })}\n`); } catch { /* the throw below still fails the caller */ }
  }
  return new NetworkRefused(host, port, via);
}

/** Read the target of Socket#connect's overloads: { path } for a unix socket, else { host, port }. */
export function connectTarget(args) {
  const [a, b] = args;
  if (Array.isArray(a)) return connectTarget(a); // net.connect normalises to [options, cb] internally
  if (a !== null && typeof a === "object") return typeof a.path === "string" ? { path: a.path } : { host: a.host ?? "localhost", port: a.port };
  if (typeof a === "string" && !/^\d+$/.test(a)) return { path: a };
  return { host: typeof b === "string" ? b : "localhost", port: a };
}

export function install() {
  if (globalThis[INSTALLED]) return false;
  globalThis[INSTALLED] = true;
  const connect = net.Socket.prototype.connect;
  net.Socket.prototype.connect = function guardedConnect(...args) {
    const t = connectTarget(args);
    if (t.path === undefined && !isLoopback(t.host)) throw refuse(t.host, t.port, "socket");
    return connect.apply(this, args);
  };
  const send = dgram.Socket.prototype.send;
  dgram.Socket.prototype.send = function guardedSend(...args) {
    const addr = args.find((x, i) => i > 0 && typeof x === "string");
    if (addr !== undefined && !isLoopback(addr)) throw refuse(addr, null, "udp");
    return send.apply(this, args);
  };
  const dconnect = dgram.Socket.prototype.connect;
  dgram.Socket.prototype.connect = function guardedUdpConnect(port, address, ...rest) {
    if (!isLoopback(typeof address === "string" ? address : "localhost")) throw refuse(address, port, "udp");
    return dconnect.call(this, port, address, ...rest);
  };
  // Name lookups are network traffic too: only localhost and literal loopback addresses are looked up.
  const lookup = dns.lookup;
  dns.lookup = function guardedLookup(host, ...rest) {
    if (isLoopback(host)) return lookup.call(dns, host, ...rest);
    const cb = rest.find((x) => typeof x === "function");
    const err = refuse(host, null, "dns");
    if (cb) { process.nextTick(cb, err); return {}; }
    throw err;
  };
  const plookup = dns.promises.lookup;
  dns.promises.lookup = (host, ...rest) => (isLoopback(host) ? plookup.call(dns.promises, host, ...rest) : Promise.reject(refuse(host, null, "dns")));
  for (const name of Object.keys(dns).filter((k) => /^resolve/.test(k) && typeof dns[k] === "function")) {
    dns[name] = (host, ...rest) => {
      const cb = rest.find((x) => typeof x === "function");
      const err = refuse(host, null, "dns");
      if (cb) { process.nextTick(cb, err); return undefined; }
      throw err;
    };
  }
  for (const name of Object.keys(dns.promises).filter((k) => /^resolve/.test(k))) dns.promises[name] = (host) => Promise.reject(refuse(host, null, "dns"));
  return true;
}

install();
