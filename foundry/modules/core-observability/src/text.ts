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
}

/** Cookie attributes: not secrets, kept so a Set-Cookie line still says what it set. */
const COOKIE_ATTRIBUTES = new Set(["path", "domain", "expires", "max-age", "samesite", "secure", "httponly", "priority", "partitioned"]);

/** Each `name=value` of a `;`-separated list loses its value; returns null when nothing was replaced. */
function redactPairs(list: string, count: { n: number }): string | null {
  let n = 0;
  const out = list.split(";").map((part) => {
    const eq = part.indexOf("=");
    if (eq < 0 || COOKIE_ATTRIBUTES.has(part.slice(0, eq).trim().toLowerCase())) return part;
    const value = part.slice(eq + 1);
    const lead = /^[ \t]*/.exec(value)?.[0] ?? "";
    const v = value.slice(lead.length);
    if (v.length === 0 || v.startsWith(PLACEHOLDER_PREFIX)) return part;
    n += 1;
    return `${part.slice(0, eq + 1)}${lead}${placeholder(v.length)}`;
  });
  if (n === 0) return null;
  count.n += n;
  return out.join(";");
}

/** `count.n` grows by the number of substrings replaced. */
export function redactStringInto(input: string, opts: TextOptions, count: { n: number }): string {
  let out = opts.learned ? replaceKnown(input, count) : input;
  for (const d of opts.detectors) {
    d.pattern.lastIndex = 0;
    out = out.replace(d.pattern, (match: string, ...groups: unknown[]) => {
      if (d.keepsLabel) {
        const label = typeof groups[0] === "string" ? groups[0] : "";
        const secret = typeof groups[1] === "string" ? groups[1] : "";
        // A value that already holds a placeholder was redacted by an earlier detector or an earlier pass.
        if (secret.length === 0 || secret.includes(PLACEHOLDER_PREFIX)) return match;
        if (d.accept && !d.accept(secret, label)) return match;
        const rest = match.slice(label.length + secret.length);
        if (d.pairs) {
          const pairs = redactPairs(secret, count);
          return pairs === null ? match : `${label}${pairs}${rest}`;
        }
        count.n += 1;
        return `${label}${placeholder(secret.length)}${rest}`;
      }
      if (match.startsWith(PLACEHOLDER_PREFIX)) return match;
      if (d.accept && !d.accept(match, "")) return match;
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
