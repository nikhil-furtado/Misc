// Shared test helpers: fixture loading, mutation helpers and error assertions.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import nodePath, { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { FOUNDRY_ROOT, SCHEMA_DIR, formatErrors, validateDocument } from "../src/index.mjs";

export { FOUNDRY_ROOT, SCHEMA_DIR };
export const TEST_DIR = dirname(fileURLToPath(import.meta.url));
export const readJson = (path) => JSON.parse(readFileSync(path, "utf8"));
export const fixture = (kind, name) => readJson(join(TEST_DIR, "fixtures", kind, name));
export const clone = (v) => structuredClone(v);

/** Apply a mutation to a copy of the good document and return it. */
export function mutate(good, fn) {
  const doc = clone(good);
  fn(doc);
  return doc;
}

export function assertValid(kind, doc) {
  const { valid, errors } = validateDocument(kind, doc);
  assert.equal(valid, true, `expected a valid ${kind}: ${formatErrors(errors).join("; ")}`);
}

/**
 * Assert the document is rejected for the intended reason: some error has this keyword and (when given)
 * this exact instance path. A bad fixture that fails for an unrelated reason does not pass.
 */
export function assertRejected(kind, doc, { keyword, path, message, label = "" }) {
  const { valid, errors } = validateDocument(kind, doc);
  assert.equal(valid, false, `expected ${kind} to be rejected ${label}`);
  const hit = errors.find((e) => (keyword === undefined || e.keyword === keyword) && (path === undefined || e.path === path)
    && (message === undefined || e.message.includes(message)));
  assert.ok(hit, `no error with keyword=${keyword} path=${path} ${label}; got ${JSON.stringify(errors.slice(0, 6))}`);
}

/** Assert the document is valid, naming the input in the failure message. */
export function assertValidLabelled(kind, doc, label) {
  const { valid, errors } = validateDocument(kind, doc);
  assert.equal(valid, true, `expected a valid ${kind} for ${label}: ${formatErrors(errors).join("; ")}`);
}

export const sha = (c) => `sha256:${c.repeat(64)}`;

// Characters spelled with fromCharCode so no editor or tool can turn them into invisible characters in this file.
export const LS = String.fromCharCode(0x2028);
export const PS = String.fromCharCode(0x2029);
export const NEL = String.fromCharCode(0x85);

// Characters that can attack a terminal or a log line, spelled with code points so no editor can hide them in this file.
export const ESC = String.fromCharCode(0x1b);
export const BEL = String.fromCharCode(0x07);
export const NUL = String.fromCharCode(0);
export const DEL = String.fromCharCode(0x7f);
/** Bidirectional overrides and isolates, zero-width characters, a byte order mark, a soft hyphen and an astral tag character. */
export const BIDI_AND_INVISIBLE = [0x202a, 0x202b, 0x202c, 0x202d, 0x202e, 0x2066, 0x2067, 0x2068, 0x2069, 0x200e, 0x200f, 0x061c, 0x200b, 0x200c, 0x200d, 0x2060, 0xfeff, 0x00ad, 0xe0041].map((c) => String.fromCodePoint(c));
/** Everything a printed error must never carry raw: control, format, line and paragraph separator characters. */
export const UNSAFE_TEXT = /[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/u;

/** Strings that must never be accepted as a relative file path inside an app or a module, by kind of trick. */
export const hostilePaths = {
  traversal: ["../escape.txt", "src/../../escape.txt", "/etc/passwd", "src\\..\\win.txt", "a/b/../c", "..", "a/..", "../", "a/../", "../../x"],
  // A line terminator in front of a traversal used to hide it from a lookahead written with ".".
  smuggled: ["x\n../../../../etc/passwd", "\n../../../etc/passwd", "x\r../..", `x${LS}../..`, `x${PS}../..`, "x\n", "\n", "x\r\ny", "a\u0000b", "a\tb", "a\u007fb", `a${NEL}b`, "../x\u0000"],
  noncanonical: ["a/./b", "./a", "a/.", ".", "a//b", "a/", "//a", "a/ /b", "a/.../b", "a/.. /b", "", "/"],
  drive: ["C:/x", "c:x", "C:\\x"],
};
export const allHostilePaths = Object.values(hostilePaths).flat();
/** Paths that must stay valid, including Next catch-all directories whose names contain three dots. */
export const safePaths = [
  "src/index.ts", "migrations", ".env.example", ".github/workflows/ci.yml", "app/(auth)/[id]/page.tsx",
  "src/app/api/files/[...key]/route.ts", "src/app/[[...slug]]/page.tsx", "src/a b.ts", "src/caf\u00e9.ts", "x/.hidden", "src/app/**", "**/*.test.ts",
];

const RISKY_ALPHABET = [".", "/", "a", "\n", "\\", " ", ":", LS];
const climbs = (n) => n === ".." || /(^|[\\/])\.\.([\\/]|$)/.test(n);

/**
 * Exhaustive property check: every string over a small risky alphabet (dots, slashes, backslash, newline, space,
 * colon, line separator) up to `max` characters that `accepts` lets through must be canonical (normalising it
 * changes nothing), relative, free of line breaks and unable to climb out under POSIX or Windows rules.
 * Returns the accepted count (so the caller can assert the check is not vacuous) and the offenders.
 */
export function escapingAccepted(accepts, max = 5) {
  const problems = [];
  let accepted = 0;
  let level = [""];
  for (let n = 1; n <= max; n++) {
    level = level.flatMap((s) => RISKY_ALPHABET.map((c) => s + c));
    for (const s of level) {
      if (!accepts(s)) continue;
      accepted++;
      const posix = nodePath.posix.normalize(s);
      const win = nodePath.win32.normalize(s);
      if (posix !== s || climbs(posix) || climbs(win) || nodePath.posix.isAbsolute(s) || nodePath.win32.isAbsolute(s)
        || /^[A-Za-z]:/.test(s) || /[\\\n\r]/.test(s) || s.includes(LS)) problems.push(s);
    }
  }
  return { accepted, problems };
}

export const LOWER = "abcdefghijklmnopqrstuvwxyz";
export const UPPER = LOWER.toUpperCase();
export const DIGITS = "0123456789";
/** A set of single characters from the strings given. */
export const chars = (...parts) => new Set(parts.flatMap((p) => [...p]));
/** Every ASCII character (controls included) and a few look-alikes, separators and invisible characters. */
export const CHAR_CANDIDATES = [
  ...Array.from({ length: 128 }, (_, i) => String.fromCharCode(i)),
  NEL, "\u00a0", "\u00e9", "\u0131", "\u2215", "\uff1b", "\uff0e", "\u202e", "\u200b", "\ufeff", LS, PS,
];

/** The candidate characters for which `pred` holds. */
export const charsWhere = (pred) => new Set(CHAR_CANDIDATES.filter(pred));
/** Characters no path may contain: backslash, controls, DEL, C1 controls and the Unicode line and paragraph separators. */
export const isForbiddenPathChar = (c) => c === "\\" || /[\u0000-\u001f\u007f-\u009f]/.test(c) || c === LS || c === PS;

/**
 * Pin a character class exactly: `make(c)` builds a document that carries `c` in the guarded position, and the
 * document must be valid when `c` is in `allowed` and invalid for every other candidate. A character added to or
 * removed from a pattern class, or an anchor lost, changes the answer for some candidate.
 */
export function assertCharacterSet(kind, make, allowed, what) {
  for (const c of CHAR_CANDIDATES) {
    const { valid } = validateDocument(kind, make(c));
    assert.equal(valid, allowed.has(c), `${what}: ${JSON.stringify(c)} should be ${allowed.has(c) ? "accepted" : "rejected"}`);
  }
}
