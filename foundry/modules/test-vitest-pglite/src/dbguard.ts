// Refuse to reset anything that is not plainly a test database.
//
// A reset helper imported from a one-off script once truncated a development database: no prompt, no message, and
// the reset deliberately walks through every append-only trigger. So: production and staging refuse outright; a
// database (or PGlite folder) must be named like a test one ("test" as a whole word: "app_test", "test-db", never
// "latest" or "contest"); the server must be this machine (loopback or a unix socket) unless a reason is given;
// and nothing here ever echoes a URL, which can carry a password.
import { assertNotProduction, type EnvSource } from "../../core-config-env/src/index";

/** Every schema the test world creates starts with this prefix; reset() touches nothing else. */
export const TEST_SCHEMA_PREFIX = "foundry_test_";

export interface PgTarget {
  /** Host names or socket directories, in order (libpq allows a list). An empty list means the driver default. */
  readonly hosts: readonly string[];
  readonly database: string;
  readonly user: string;
}

function decode(x: string): string {
  try {
    return decodeURIComponent(x);
  } catch {
    return x;
  }
}

/**
 * Read a postgres:// or postgresql:// URL the way the drivers do, including an empty host with ?host=<socket dir>
 * (which the WHATWG URL parser refuses). Throws, without the URL in the message, on anything else.
 */
export function parsePgUrl(url: string): PgTarget {
  const m = /^(postgres|postgresql):\/\//i.exec(url.trim());
  if (m === null) throw new Error("not a postgres:// or postgresql:// URL");
  const rest = url.trim().slice(m[0].length);
  const end = rest.search(/[/?#]/);
  const authority = end === -1 ? rest : rest.slice(0, end);
  const at = authority.lastIndexOf("@");
  const userinfo = at === -1 ? "" : authority.slice(0, at);
  const hostpart = authority.slice(at + 1);
  let tail: URL;
  try {
    tail = new URL("postgres://x" + (end === -1 ? "" : rest.slice(end)));
  } catch {
    throw new Error("the postgres URL could not be read");
  }
  const q = tail.searchParams;
  const fromQuery = q.get("host");
  const hosts = (fromQuery !== null ? fromQuery.split(",") : hostpart === "" ? [] : hostpart.split(","))
    .map((h) => decode(h.trim()).replace(/^\[(.*)\](?::\d+)?$/, "$1").replace(/^([^:/]+):\d+$/, "$1"))
    .filter((h) => h !== "");
  const colon = userinfo.indexOf(":");
  const user = q.get("user") ?? decode(colon === -1 ? userinfo : userinfo.slice(0, colon));
  const database = q.get("dbname") ?? decode(tail.pathname.slice(1));
  return { hosts, database, user };
}

/** Loopback names and addresses (localhost, *.localhost, 127.0.0.0/8, ::1 and its v4-mapped forms) or a socket path. */
export function isLocalHost(host: string): boolean {
  const h = host.trim().toLowerCase().replace(/^\[(.*)\]$/, "$1");
  if (h.startsWith("/")) return true; // a unix socket directory or path
  if (h === "localhost" || h.endsWith(".localhost")) return true;
  if (/^127(?:\.(?:25[0-5]|2[0-4]\d|1?\d?\d)){3}$/.test(h)) return true;
  if (h === "::1" || h === "0:0:0:0:0:0:0:1") return true;
  return /^(?:0:0:0:0:0|::)ffff:127(?:\.\d{1,3}){3}$/.test(h);
}

/** "test" or "tests" as a whole word of the name (separated by _ - . / or an end), any case. */
export function looksLikeTestName(name: string): boolean {
  return /(?:^|[_\-./])tests?(?:$|[_\-./])/i.test(name);
}

export interface TestDatabaseTarget {
  /** A postgres URL whose whole database would be reset. */
  readonly url?: string;
  /** A PGlite data folder; undefined or "memory://" is an in-memory database and always allowed. */
  readonly dataDir?: string;
}

export interface GuardOptions {
  /** The environment that names the deployment (APP_ENV); production and staging refuse. */
  readonly env: EnvSource;
  /** A reason to allow a non-local server; without one, only loopback and unix sockets pass. */
  readonly allowRemote?: string | undefined;
}

/** Throw unless `target` is plainly a test database on this machine, outside production. Never echoes the URL. */
export function assertTestDatabase(target: TestDatabaseTarget, opts: GuardOptions): void {
  assertNotProduction(opts.env, "resetting a database");
  if (target.url === undefined && target.dataDir === undefined) return; // a fresh in-memory PGlite
  if (target.dataDir !== undefined && target.dataDir !== "memory://") {
    if (!target.dataDir.split(/[\\/]/).some((seg) => looksLikeTestName(seg))) {
      throw new Error("refusing to reset a PGlite folder whose path does not name a test database (put 'test' in a folder name, e.g. .data/test-db)");
    }
  }
  if (target.url !== undefined) {
    const t = parsePgUrl(target.url);
    if (!looksLikeTestName(t.database)) {
      throw new Error(`refusing to reset database "${t.database}": its name does not say test (use a name such as app_test)`);
    }
    remoteCheck(t, opts.allowRemote);
  }
}

/** Throw unless every host of the target is local, or a reason for a remote server was given. */
export function remoteCheck(t: PgTarget, allowRemote: string | undefined): void {
  const remote = t.hosts.filter((h) => !isLocalHost(h));
  if (remote.length > 0 && (allowRemote === undefined || allowRemote.trim() === "")) {
    throw new Error("refusing a postgres server that is not this machine (loopback or a unix socket); set FOUNDRY_PG_ALLOW_REMOTE=<reason> to mean it");
  }
}

/** Throw unless `schema` is a name the test world makes. */
export function assertTestSchema(schema: string): void {
  if (!schema.startsWith(TEST_SCHEMA_PREFIX) || !/^[a-z0-9_]+$/.test(schema)) {
    throw new Error(`refusing to touch schema "${schema}": only schemas named ${TEST_SCHEMA_PREFIX}* belong to the test world`);
  }
}
