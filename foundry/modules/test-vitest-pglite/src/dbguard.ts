// Refuse to reset anything that is not plainly a test database (a reset run from a one-off script once truncated a
// development database, append-only triggers and all). Production and staging refuse; a database or PGlite folder
// must be named like a test one ("test" as a whole word: never "latest"); the server must be this machine unless a
// reason is given; a URL drivers could read two ways refuses; and nothing echoes a URL, which can carry a password.
import { assertNotProduction, type EnvSource } from "../../core-config-env/src/index";

/** Every database the test world creates on a server starts with this prefix; close() drops nothing else. */
export const TEST_DB_PREFIX = "foundry_test_";

export interface PgTarget {
  readonly hosts: readonly string[]; // host names or socket directories, never empty
  readonly ports: readonly number[]; // one per host: 5432 when the URL names none (PGPORT is never read)
  readonly database: string; // "" when the URL names none
  readonly user: string; // "" when the URL names none
}

function decode(x: string): string {
  try {
    return decodeURIComponent(x);
  } catch {
    return x;
  }
}

const SINGLE = ["host", "port", "dbname", "user", "password"];

/**
 * Read a postgres:// or postgresql:// URL exactly as the pinned postgres-js driver does (the authority ends at the
 * first / or ?, an empty ?host= is absent, a ?host= list replaces the authority's hosts), and refuse the spellings it
 * could read differently from a person or another driver: a '#', a repeated host, port, dbname, user or password,
 * or no host at all (the driver would fall back to PGHOST). Throws, without the URL in the message.
 */
export function parsePgUrl(url: string): PgTarget {
  const m = /^postgres(?:ql)?:\/\//i.exec(url);
  if (m === null) throw new Error("not a postgres:// or postgresql:// URL");
  if (url.includes("#")) throw new Error("refusing a postgres URL with '#': drivers disagree on where it ends");
  const rest = url.slice(m[0].length);
  const end = rest.search(/[/?]/);
  const authority = end === -1 ? rest : rest.slice(0, end);
  const at = authority.lastIndexOf("@");
  let tail: URL;
  try {
    tail = new URL("postgres://x" + (end === -1 ? "" : rest.slice(end)));
  } catch {
    throw new Error("the postgres URL could not be read");
  }
  const q = tail.searchParams;
  for (const k of SINGLE) if (q.getAll(k).length > 1) throw new Error(`refusing a postgres URL that names ${k} twice`);
  const given = q.get("host") || "";
  const targets = (given !== "" ? given : authority.slice(at + 1))
    .split(",")
    .filter(Boolean)
    .map((piece) => {
      const p = /^\[([^\]]*)\](?::(\d*))?$/.exec(piece) ?? /^([^:]*)(?::(\d*))?$/.exec(piece);
      const host = p === null ? piece : (p[1] ?? "");
      return { host: given !== "" ? host : decode(host), port: p?.[2] ? Number(p[2]) : 5432 };
    });
  if (targets.length === 0 || targets.some((t) => t.host.trim() === "")) {
    throw new Error("refusing a postgres URL that names no host (the driver would fall back to PGHOST)");
  }
  const qp = q.get("port") || "";
  const list = qp === "" ? [] : qp.split(",").map(Number);
  if (list.length > 1 && list.length !== targets.length) throw new Error("the postgres URL's ports do not match its hosts");
  const ports = targets.map((t, i) => (list.length === 0 ? t.port : (list[list.length > 1 ? i : 0] ?? NaN)));
  if (ports.some((p) => !Number.isInteger(p) || p < 1 || p > 65535)) throw new Error("the postgres URL names a port that is not a port number");
  const userinfo = at === -1 ? "" : authority.slice(0, at);
  const colon = userinfo.indexOf(":");
  const user = q.get("user") || decode(colon === -1 ? userinfo : userinfo.slice(0, colon));
  const database = q.get("dbname") || decode(tail.pathname).slice(1);
  return { hosts: targets.map((t) => t.host), ports, database, user };
}

/** Loopback addresses (127.0.0.0/8, ::1 and its v4-mapped forms), the name localhost, or a socket path. */
export function isLocalHost(host: string): boolean {
  const h = host.trim().toLowerCase().replace(/^\[(.*)\]$/, "$1");
  if (h.startsWith("/")) return true; // a unix socket directory or path
  if (h === "localhost") return true; // never *.localhost: those names go to DNS like any other
  if (/^127(?:\.(?:25[0-5]|2[0-4]\d|1?\d?\d)){3}$/.test(h)) return true;
  if (h === "::1" || h === "0:0:0:0:0:0:0:1") return true;
  return /^(?:0:0:0:0:0|::)ffff:127(?:\.\d{1,3}){3}$/.test(h);
}

/** "test" or "tests" as a whole word of the name (separated by _ - . / or an end), any case. */
export function looksLikeTestName(name: string): boolean {
  return /(?:^|[_\-./])tests?(?:$|[_\-./])/i.test(name);
}

/** The last segment of a folder path after "." and ".." are applied; undefined when that depends on the cwd. */
function folderName(dir: string): string | undefined {
  const out: string[] = [];
  for (const seg of dir.split(/[\\/]/)) {
    if (seg === "" || seg === ".") continue;
    if (seg === ".." && out.length > 0 && out[out.length - 1] !== "..") out.pop();
    else out.push(seg);
  }
  const last = out[out.length - 1];
  return last === undefined || last === ".." ? undefined : last;
}

export interface TestDatabaseTarget {
  readonly url?: string; // a postgres URL whose whole database would be reset
  readonly dataDir?: string; // a PGlite folder; "memory://" (or none) is always allowed
}

export interface GuardOptions {
  readonly env: EnvSource; // names the deployment (APP_ENV): production and staging refuse
  readonly allowRemote?: string | undefined; // a reason to allow a server that is not this machine
}

/** Throw unless `target` is plainly a test database on this machine, outside production. Never echoes the URL. */
export function assertTestDatabase(target: TestDatabaseTarget, opts: GuardOptions): void {
  assertNotProduction(opts.env, "resetting a database");
  if (target.dataDir !== undefined && target.dataDir !== "memory://") {
    const name = folderName(target.dataDir);
    if (name === undefined || !looksLikeTestName(name)) {
      throw new Error("refusing a PGlite folder whose own name does not say test (name the data folder itself, e.g. .data/test-db)");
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

/** Throw unless `name` is a database name the test world makes (foundry_test_<pid>_<hex>). */
export function assertTestDbName(name: string): void {
  if (!name.startsWith(TEST_DB_PREFIX) || !/^[a-z0-9_]+$/.test(name)) {
    throw new Error(`refusing to touch database "${name}": only databases named ${TEST_DB_PREFIX}* belong to the test world`);
  }
}
