// Small pure text and statistics helpers. Zero-safe (no NaN% on an empty table), code-point safe (an emoji or a
// supplementary-plane letter is never cut in half) and clock-free (relativeLabel takes `now`).
import { instantFromText } from "./zone";

/** value limited to [min, max]; min > max is a RangeError. NaN stays NaN. */
export function clamp(value: number, min: number, max: number): number {
  if (!(min <= max)) throw new RangeError("clamp needs min <= max");
  return Math.min(Math.max(value, min), max);
}

/** part / total as a percentage; 0 (never NaN or Infinity) when total is 0 or an input is not finite. */
export function percent(part: number, total: number): number {
  const p = (part / total) * 100;
  return total === 0 || !Number.isFinite(p) ? 0 : p;
}

/** '42%' with a fixed number of digits (0-20); never '-0%', and '—' for a value that is not finite. */
export function formatPercent(value: number, digits = 0): string {
  if (!Number.isInteger(digits) || digits < 0 || digits > 20) throw new RangeError("digits must be 0-20");
  if (!Number.isFinite(value)) return "—";
  const text = value.toFixed(digits);
  return `${Number(text) === 0 ? text.replace(/^-/, "") : text}%`;
}

/** Rows grouped by a key, in first-seen order. */
export function groupBy<T, K>(items: readonly T[], key: (item: T) => K): Map<K, T[]> {
  const out = new Map<K, T[]>();
  for (const item of items) {
    const k = key(item);
    const list = out.get(k);
    if (list) list.push(item);
    else out.set(k, [item]);
  }
  return out;
}

/** Sum of numbers, or of a value read from each item; 0 for an empty list. */
export function sum(values: readonly number[]): number;
export function sum<T>(items: readonly T[], value: (item: T) => number): number;
export function sum<T>(items: readonly T[], value?: (item: T) => number): number {
  let total = 0;
  for (const item of items) total += value ? value(item) : (item as unknown as number);
  return total;
}

function sorted(values: readonly number[]): number[] {
  if (!values.every(Number.isFinite)) throw new RangeError("statistics need finite numbers");
  return [...values].sort((a, b) => a - b);
}

/** Median; 0 for an empty list. A NaN or infinite value is a RangeError (it would corrupt the sort). */
export function median(values: readonly number[]): number {
  const s = sorted(values);
  if (s.length === 0) return 0;
  const mid = Math.floor(s.length / 2);
  return s.length % 2 === 0 ? between(s[mid - 1] ?? 0, s[mid] ?? 0, 0.5) : (s[mid] ?? 0);
}

/** p-th percentile (0-100) with linear interpolation between ranks (p95 latency); 0 for an empty list. */
export function percentile(values: readonly number[], p: number): number {
  if (!(p >= 0 && p <= 100)) throw new RangeError("p must be 0-100");
  const s = sorted(values);
  if (s.length === 0) return 0;
  const rank = (p / 100) * (s.length - 1);
  return between(s[Math.floor(rank)] ?? 0, s[Math.ceil(rank)] ?? 0, rank - Math.floor(rank));
}

/** lo + (hi - lo) * f without overflowing to Infinity when lo and hi are both huge (finite in, finite out). */
function between(lo: number, hi: number, f: number): number {
  const span = hi - lo;
  return Number.isFinite(span) ? lo + span * f : lo * (1 - f) + hi * f;
}

const chars = (text: string): string[] => Array.from(text);

/** Avatar initials: first letters of the first and last words, or the first two of a single word; '?' when empty. */
export function initials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean).map(chars);
  const first = words[0];
  const last = words[words.length - 1];
  if (!first || !last) return "?";
  const picked = words.length === 1 ? first.slice(0, 2) : [first[0] ?? "", last[0] ?? ""];
  return picked.map((c) => (chars(c.toUpperCase()).length === 1 ? c.toUpperCase() : c)).join(""); // 'ß' stays 'ß', not 'SS'
}

/** The word for a count: one when count is exactly 1, otherwise many (default one + 's'). Returns the word only. */
export function pluralize(count: number, one: string, many = `${one}s`): string {
  return count === 1 ? one : many;
}

/** At most max characters (code points) including the trailing '…', cut on a word boundary when one is near. */
export function truncateWords(text: string, max: number): string {
  if (!Number.isInteger(max) || max < 1) throw new RangeError("max must be a whole number >= 1");
  const all = chars(text);
  if (all.length <= max) return text;
  const cut = all.slice(0, max - 1).join("");
  const space = cut.lastIndexOf(" ");
  const kept = space > 0 && chars(cut.slice(0, space)).length > (max - 1) * 0.6 ? cut.slice(0, space) : cut;
  return `${kept.trimEnd()}…`;
}

/** Mask all but the last `visible` characters (at most 8 bullets shown); '—' for empty, fully masked when short. */
export function maskIdentifier(value: string | null | undefined, visible = 4): string {
  if (!Number.isInteger(visible) || visible < 0) throw new RangeError("visible must be a whole number >= 0");
  if (!value) return "—";
  const all = chars(value);
  if (all.length <= visible) return "•".repeat(all.length);
  return `${"•".repeat(Math.min(all.length - visible, 8))}${visible === 0 ? "" : all.slice(-visible).join("")}`;
}

/** URL slug: accents folded, lower-case a-z0-9 joined by '-'. Text with no Latin letters or digits gives ''. */
export function slugify(text: string): string {
  return text
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/** JSON with object keys sorted at every depth, so equal data gives equal text (hashes, cache keys, snapshots). Same
 * values as JSON.stringify otherwise: holes are null, boxed primitives unwrap, toJSON gets its key. */
export function stableStringify(value: unknown): string {
  const out = encode(value, "", new Set());
  if (out === undefined) throw new TypeError("stableStringify needs a JSON value");
  return out;
}

function encode(value: unknown, key: string, path: Set<object>): string | undefined {
  const toJSON = (value as { toJSON?: unknown } | null | undefined)?.toJSON;
  let v: unknown = typeof toJSON === "function" ? (toJSON as (k: string) => unknown).call(value, key) : value;
  if (v instanceof Number || v instanceof String || v instanceof Boolean || v instanceof BigInt) v = v.valueOf();
  if (v === null || typeof v !== "object") return typeof v === "bigint" ? bigint() : JSON.stringify(v);
  if (path.has(v)) throw new TypeError("stableStringify: circular structure");
  path.add(v);
  const o = v as Record<string, unknown>;
  const body = Array.isArray(v)
    ? `[${Array.from(v, (x: unknown, i) => encode(x, String(i), path) ?? "null").join(",")}]`
    : `{${Object.keys(o).sort().flatMap((k) => {
        const e = encode(o[k], k, path);
        return e === undefined ? [] : [`${JSON.stringify(k)}:${e}`];
      }).join(",")}}`;
  path.delete(v);
  return body;
}

function bigint(): never {
  throw new TypeError("stableStringify: BigInt has no JSON form");
}

/** 'just now', '5 min ago', 'in 3h', 'yesterday', '4 days ago', '2 weeks ago', '3 months ago', '1 year ago'; '—' if
 * invalid. Text must be ISO with Z or an offset: bare local text would be read in the server's zone, so it is '—'. */
export function relativeLabel(at: Date | string | number, now: Date): string {
  const t = at instanceof Date ? at.getTime() : typeof at === "string" ? (instantFromText(at) ?? Number.NaN) : at;
  const diff = now.getTime() - t;
  if (!Number.isFinite(diff)) return "—";
  const future = diff < 0;
  const minutes = Math.floor(Math.abs(diff) / 60_000);
  const say = (n: number, unit: string, short = false): string => {
    const word = short ? unit : ` ${unit}${n === 1 ? "" : "s"}`;
    return future ? `in ${n}${word}` : `${n}${word} ago`;
  };
  const days = Math.floor(minutes / 1440);
  if (minutes < 1) return "just now";
  if (minutes < 60) return say(minutes, " min", true);
  if (minutes < 1440) return say(Math.floor(minutes / 60), "h", true);
  if (days === 1) return future ? "tomorrow" : "yesterday";
  if (days < 7) return say(days, "day");
  if (days < 30) return say(Math.floor(days / 7), "week");
  if (days < 365) return say(Math.floor(days / 30), "month");
  return say(Math.floor(days / 365), "year");
}

/** prefix + n zero-padded to width ('INV-0042'); n is a whole number >= 0 and is never cut when wider than width. */
export function formatSequence(prefix: string, n: number, width = 4): string {
  if (!Number.isSafeInteger(n) || n < 0) throw new RangeError("n must be a whole number >= 0");
  if (!Number.isInteger(width) || width < 1 || width > 20) throw new RangeError("width must be 1-20");
  return `${prefix}${String(n).padStart(width, "0")}`;
}
