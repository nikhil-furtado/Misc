// Identifiers: prefixed monotonic ULIDs (`usr_01J...`), short public codes, and SHA-256 deterministic ids and
// uuids for idempotent writes. Randomness comes only from crypto; time only from an injectable clock.
import { createHash, randomFillSync } from "node:crypto";

/** Crockford base32: no I, L, O or U, so a code read aloud or typed back cannot be misread. */
const CROCKFORD = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";
const PREFIX = /^[a-z][a-z0-9]{1,7}$/;
const ID = /^([a-z][a-z0-9]{1,7})_([0-7][0-9A-HJKMNP-TV-Z]{25})$/;
const MAX_TIME = 2 ** 48 - 1;

/** A prefixed id. `Id<"usr">` is not assignable to `Id<"inv">`. Store it as `varchar(32)`. */
export type Id<P extends string = string> = `${P}_${string}`;

export interface IdSourceOptions {
  /** Milliseconds since the epoch. Default `Date.now`. */
  now?: () => number;
  /** Fills a buffer with random bytes. Default node:crypto. Tests inject a seeded filler. */
  random?: (bytes: Uint8Array) => void;
}

export interface IdSource {
  /** A new id, lexicographically ordered by creation time, strictly increasing within this source. */
  newId<P extends string>(prefix: P): Id<P>;
  /** A short unguessable code for people to read or type (verification links, references). Never time-derived. */
  newPublicCode(length?: number): string;
}

function assertPrefix(prefix: string): void {
  if (!PREFIX.test(prefix)) throw new RangeError("an id prefix is 2 to 8 lower-case letters or digits, starting with a letter");
}

/** Registers the app's prefixes once, so a typo is a type error: `const P = definePrefixes({ user: "usr" })`. */
export function definePrefixes<const T extends Record<string, string>>(prefixes: T): Readonly<T> {
  const seen = new Set<string>();
  for (const [name, prefix] of Object.entries(prefixes)) {
    assertPrefix(prefix);
    if (seen.has(prefix)) throw new RangeError(`id prefix ${prefix} is registered twice (second time for ${name})`);
    seen.add(prefix);
  }
  return Object.freeze({ ...prefixes });
}

function encodeTime(ms: number): string {
  let out = "";
  for (let i = 0, t = ms; i < 10; i++, t = Math.floor(t / 32)) out = CROCKFORD.charAt(t % 32) + out;
  return out;
}

/** Adds one to a base32 string; null when it overflows. */
function increment(body: string): string | null {
  const chars = body.split("");
  for (let i = chars.length - 1; i >= 0; i--) {
    const v = CROCKFORD.indexOf(chars[i] ?? "0");
    if (v < 31) {
      chars[i] = CROCKFORD.charAt(v + 1);
      return chars.join("");
    }
    chars[i] = "0";
  }
  return null;
}

/** An id source with its own clock, randomness and monotonic state. The module-level functions use a default one. */
export function createIdSource(options: IdSourceOptions = {}): IdSource {
  const now = options.now ?? Date.now;
  const fill = options.random ?? ((b: Uint8Array) => void randomFillSync(b));
  const randomChars = (n: number): string => {
    const bytes = new Uint8Array(n);
    fill(bytes);
    let out = "";
    for (const b of bytes) out += CROCKFORD.charAt(b % 32); // 256 is a multiple of 32: no bias
    return out;
  };
  let lastTime = -1;
  let lastRandom = "";
  return {
    newId<P extends string>(prefix: P): Id<P> {
      assertPrefix(prefix);
      const t = now();
      if (!Number.isSafeInteger(t) || t < 0 || t > MAX_TIME) throw new RangeError("the clock gave a time a ULID cannot hold");
      if (t <= lastTime) {
        // Same millisecond, or the clock stepped back: keep the last time and count up, so order never breaks.
        const next = increment(lastRandom);
        if (next === null) throw new RangeError("more ids in one millisecond than a ULID can order");
        lastRandom = next;
      } else {
        lastTime = t;
        lastRandom = randomChars(16);
      }
      return `${prefix}_${encodeTime(lastTime)}${lastRandom}`;
    },
    newPublicCode(length = 12): string {
      if (!Number.isInteger(length) || length < 6 || length > 64) throw new RangeError("a public code is 6 to 64 characters");
      return randomChars(length);
    },
  };
}

const defaultSource = createIdSource();

/** A new prefixed ULID: `newId("usr")` -> `usr_01J...` (30 characters with a 3-letter prefix). */
export function newId<P extends string>(prefix: P): Id<P> {
  return defaultSource.newId(prefix);
}

/** A random Crockford code (default 12 characters, 60 bits). Not a document number: numbering is a separate concern. */
export function newPublicCode(length = 12): string {
  return defaultSource.newPublicCode(length);
}

/** The bytes hashed for a deterministic id: every part framed with its type and length, so no two lists collide. */
function framed(parts: readonly (string | number)[]): string {
  return parts
    .map((p) => {
      if (typeof p === "number" && Number.isFinite(p)) return `n${String(p).length}:${p}`;
      // UTF-8 turns every lone surrogate into U+FFFD, so two different texts would hash alike: refuse them.
      if (typeof p !== "string" || LONE_SURROGATE.test(p)) throw new RangeError("a deterministic id part is well-formed text or a finite number");
      return `s${p.length}:${p}`;
    })
    .join("|");
}
const LONE_SURROGATE = /[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/;

/**
 * The same id for the same parts on every run (seeds, imports, idempotent upserts). SHA-256 of the framed parts;
 * never a hand-rolled hash. Shaped like newId's output, but its "time" field carries no time.
 */
export function deterministicId<P extends string>(prefix: P, ...parts: readonly (string | number)[]): Id<P> {
  assertPrefix(prefix);
  if (parts.length === 0) throw new RangeError("deterministicId needs at least one part");
  const digest = createHash("sha256").update(`${prefix}\u0000${framed(parts)}`, "utf8").digest();
  let body = CROCKFORD.charAt((digest[0] ?? 0) % 8); // first character 0-7, like a ULID
  for (let i = 1; i < 26; i++) body += CROCKFORD.charAt((digest[i] ?? 0) % 32);
  return `${prefix}_${body}`;
}

/**
 * A uuid derived from a namespace and a key (SHA-256, RFC 9562 version 8 layout) for uuid primary keys that must
 * dedupe: the second insert of the same key conflicts in the database instead of racing a read-then-write check.
 */
export function deterministicUuid(namespace: string, key: string): string {
  if (namespace.length === 0 || key.length === 0) throw new RangeError("deterministicUuid needs a namespace and a key");
  const b = createHash("sha256").update(framed([namespace, key]), "utf8").digest().subarray(0, 16);
  b[6] = ((b[6] ?? 0) & 0x0f) | 0x80;
  b[8] = ((b[8] ?? 0) & 0x3f) | 0x80;
  const hex = Buffer.from(b).toString("hex");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

/** Splits a prefixed id; null when the value is not one (or, with `expected`, has another prefix). */
export function parseId<P extends string = string>(value: unknown, expected?: P): { prefix: P; ts: Date } | null {
  if (typeof value !== "string") return null;
  const m = ID.exec(value);
  if (!m || (expected !== undefined && m[1] !== expected)) return null;
  let ms = 0;
  for (const ch of (m[2] ?? "").slice(0, 10)) ms = ms * 32 + CROCKFORD.indexOf(ch);
  return { prefix: m[1] as P, ts: new Date(ms) };
}
