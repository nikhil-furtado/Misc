// String-level redaction: remembered values first (so a known secret goes whole, before any shape splits it), then
// the shape table in order, then personal details when asked. Every pass leaves an existing placeholder alone, so
// redacting twice is a no-op: logs are redacted again by the transport, and a second pass must not rewrite
// `[redacted:24chars]` as `[redacted:18chars]` or count a redaction that did not happen.
import type { Detector } from "./detectors";
import { PERSONAL_DETECTORS } from "./detectors";
import { PLACEHOLDER_PREFIX, placeholder, replaceKnown } from "./learned";

export interface TextOptions {
  readonly detectors: readonly Detector[];
  readonly learned: boolean;
  readonly personal: boolean;
  /** The redactor's own credential words (`extraKeys`): a text label with one of them is a credential label too. */
  readonly extraLabel?: ((key: string) => boolean) | undefined;
}

/** Cookie attributes: not secrets, kept so a Set-Cookie line still says what it set. */
const COOKIE_ATTRIBUTES = new Set(["path", "domain", "expires", "max-age", "samesite", "secure", "httponly", "priority", "partitioned"]);

/** Placeholders inside a value, and what may sit between them without holding a secret (spacing, closing punctuation). */
const PLACEHOLDER_ANY = /\[redacted:\d{1,9}chars\]/g;
const BETWEEN = /^(?:[\s"',;)\]}]*|\s*(?:bearer|basic|digest|token|key)\s+)$/i;

/**
 * A value that already holds placeholders (an earlier detector, an earlier pass, a remembered value) keeps them, and
 * every other piece of it is replaced, so a remembered secret followed by more of the value cannot leave that rest
 * behind. Returns null when nothing was replaced: a value that is only placeholders is already redacted.
 */
function redactAround(value: string, count: { n: number }): string | null {
  let n = 0;
  let out = "";
  let last = 0;
  const piece = (s: string): string => {
    if (s.length === 0 || BETWEEN.test(s)) return s;
    n += 1;
    return placeholder(s.length);
  };
  PLACEHOLDER_ANY.lastIndex = 0;
  for (let m = PLACEHOLDER_ANY.exec(value); m !== null; m = PLACEHOLDER_ANY.exec(value)) {
    out += piece(value.slice(last, m.index)) + m[0];
    last = m.index + m[0].length;
  }
  out += piece(value.slice(last));
  if (n === 0) return null;
  count.n += n;
  return out;
}

/** The replacement for one value (a whole value, or what is left of it beside placeholders); null leaves it as it is. */
function replaceValue(value: string, count: { n: number }): string | null {
  if (value.length === 0) return null;
  if (value.includes(PLACEHOLDER_PREFIX)) return redactAround(value, count);
  count.n += 1;
  return placeholder(value.length);
}

/** Each `name=value` of a `;`-separated list loses its value; returns null when nothing was replaced. */
function redactPairs(list: string, count: { n: number }): string | null {
  let n = 0;
  const out = list.split(";").map((part) => {
    const eq = part.indexOf("=");
    if (eq < 0 || COOKIE_ATTRIBUTES.has(part.slice(0, eq).trim().toLowerCase())) return part;
    const value = part.slice(eq + 1);
    const lead = /^[ \t]*/.exec(value)?.[0] ?? "";
    const one = { n: 0 };
    const v = replaceValue(value.slice(lead.length), one);
    if (v === null) return part;
    n += one.n;
    return `${part.slice(0, eq + 1)}${lead}${v}`;
  });
  if (n === 0) return null;
  count.n += n;
  return out.join(";");
}

/** The replacement for a labelled value, or null when the detector vetoes it or it is already redacted. */
function labelledValue(d: Detector, label: string, secret: string, count: { n: number }, extra: TextOptions["extraLabel"]): string | null {
  if (secret.length === 0) return null;
  if (d.accept && !d.accept(secret, label, extra)) return null;
  return d.pairs ? redactPairs(secret, count) : replaceValue(secret, count);
}

/**
 * A detector whose pattern matches only the label: each accepted label's value is found by `valueEnd` and consumed,
 * so no character is scanned as a value twice and a refused label costs only its own match.
 */
function scanLabelled(input: string, d: Detector, valueEnd: NonNullable<Detector["valueEnd"]>, count: { n: number }, extra: TextOptions["extraLabel"]): string {
  const re = d.pattern;
  re.lastIndex = 0;
  let out = "";
  let last = 0;
  for (let m = re.exec(input); m !== null; m = re.exec(input)) {
    const label = m[1] ?? m[0];
    const from = m.index + m[0].length;
    if (m[0].length === 0) { re.lastIndex = m.index + 1; continue; }
    if (d.acceptLabel && !d.acceptLabel(label, extra)) continue;
    const end = Math.min(input.length, Math.max(from, valueEnd(input, from, label)));
    re.lastIndex = end;
    const body = labelledValue(d, label, input.slice(from, end), count, extra);
    if (body === null) continue;
    out += input.slice(last, from) + body;
    last = end;
  }
  return last === 0 ? input : out + input.slice(last);
}

/** `count.n` grows by the number of substrings replaced. */
export function redactStringInto(input: string, opts: TextOptions, count: { n: number }): string {
  let out = opts.learned ? replaceKnown(input, count) : input;
  for (const d of opts.detectors) {
    if (d.keepsLabel && d.valueEnd) { out = scanLabelled(out, d, d.valueEnd, count, opts.extraLabel); continue; }
    d.pattern.lastIndex = 0;
    out = out.replace(d.pattern, (match: string, ...groups: unknown[]) => {
      if (d.keepsLabel) {
        const label = typeof groups[0] === "string" ? groups[0] : "";
        const secret = typeof groups[1] === "string" ? groups[1] : "";
        if (d.acceptLabel && !d.acceptLabel(label, opts.extraLabel)) return match;
        const body = labelledValue(d, label, secret, count, opts.extraLabel);
        return body === null ? match : `${label}${body}${match.slice(label.length + secret.length)}`;
      }
      if (match.startsWith(PLACEHOLDER_PREFIX)) return match;
      if (d.accept && !d.accept(match, "", opts.extraLabel)) return match;
      count.n += 1;
      return placeholder(match.length);
    });
  }
  if (opts.personal) {
    for (const p of PERSONAL_DETECTORS) {
      p.pattern.lastIndex = 0;
      out = out.replace(p.pattern, (...args: unknown[]) => {
        count.n += 1;
        const label = typeof args[1] === "string" ? args[1] : "";
        return p.by.replace("$1", label);
      });
    }
  }
  return out;
}
