// The learned-secret registry: shape matching misses secrets of unknown shape, so every secret the app loads is
// remembered by value and replaced wherever it appears. Bounded (count and length) because every redaction scans for
// every remembered value, and short values are refused because they would redact common words.
import { isSensitiveKey } from "./keys";

export const SECRET_MIN_LENGTH = 8;
export const SECRET_MAX_LENGTH = 4096;
export const SECRET_CAP = 256;

/** The placeholder every redaction writes: the length survives, the value does not. */
export const placeholder = (length: number): string => `[redacted:${length}chars]`;
export const PLACEHOLDER_PREFIX = "[redacted:";
const PLACEHOLDER_SOURCE = String.raw`\[redacted:\d{1,9}chars\]`;
export const PLACEHOLDER_EXACT = new RegExp(`^${PLACEHOLDER_SOURCE}$`);

const known = new Map<string, string | null>();
let pattern: RegExp | null = null;
let version = 0;

const escapeRe = (s: string): string => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** The forms one value takes in text: itself and, when different, its URL-encoded form (it may sit in a query). */
function forms(value: string): string[] {
  const enc = encodeURIComponent(value);
  return enc === value ? [value] : [value, enc];
}

/**
 * Remember a secret so it is replaced wherever it appears. Returns false (and remembers nothing) for a value shorter
 * than SECRET_MIN_LENGTH after trimming, longer than SECRET_MAX_LENGTH, or when SECRET_CAP values are already held.
 */
export function rememberSecret(value: string | null | undefined, opts: { label?: string } = {}): boolean {
  const v = typeof value === "string" ? value.trim() : "";
  if (v.length < SECRET_MIN_LENGTH || v.length > SECRET_MAX_LENGTH) return false;
  if (known.has(v)) return true;
  if (known.size >= SECRET_CAP) return false;
  known.set(v, opts.label ?? null);
  pattern = null;
  version += 1;
  return true;
}

export function forgetSecret(value: string | null | undefined): void {
  const v = typeof value === "string" ? value.trim() : "";
  if (known.delete(v)) { pattern = null; version += 1; }
}

/** Forget every remembered value (tests, or a process that rotates all of its secrets). */
export function clearSecrets(): void {
  known.clear();
  pattern = null;
  version += 1;
}

/** Labels and lengths of what is remembered, never the values: for a diagnostics page. */
export function knownSecretLabels(): { label: string | null; length: number }[] {
  return [...known].map(([v, label]) => ({ label, length: v.length }));
}

/**
 * Remember the values of secret-named variables from an env record the caller passes in (this module never reads
 * the environment itself). Without `names`, every variable whose name is a credential name is taken, and for
 * variables ending in URL or DSN the password inside the URL. Returns how many values were remembered.
 */
export function rememberSecretsFromEnv(env: Readonly<Record<string, string | undefined>>, opts: { names?: readonly string[] } = {}): number {
  let n = 0;
  for (const [name, value] of Object.entries(env)) {
    if (typeof value !== "string") continue;
    if (opts.names ? opts.names.includes(name) : isSensitiveKey(name)) { if (rememberSecret(value, { label: name })) n += 1; continue; }
    if (!opts.names && /(?:^|_)(?:URL|DSN|URI)$/.test(name) && URL.canParse(value)) {
      const pw = new URL(value).password;
      if (pw && rememberSecret(decodeURIComponentSafe(pw), { label: name })) n += 1;
    }
  }
  return n;
}

function decodeURIComponentSafe(s: string): string {
  try { return decodeURIComponent(s); } catch { return s; }
}

/** The state of the registry, so a redactor can cache per version. */
export const registryVersion = (): number => version;

/**
 * One alternation: an existing placeholder first (so a remembered value inside a placeholder is never rewritten,
 * which keeps redaction idempotent), then every form of every remembered value, longest first.
 */
function knownPattern(): RegExp | null {
  if (known.size === 0) return null;
  const all = [...new Set([...known.keys()].flatMap(forms))].sort((a, b) => b.length - a.length).map(escapeRe);
  return (pattern ??= new RegExp(`${PLACEHOLDER_SOURCE}|${all.join("|")}`, "g"));
}

/** Replace every remembered value in `text`; `count.n` grows by the number replaced. */
export function replaceKnown(text: string, count: { n: number }): string {
  const re = text.length >= SECRET_MIN_LENGTH ? knownPattern() : null;
  if (!re) return text;
  re.lastIndex = 0;
  return text.replace(re, (m) => {
    if (m.startsWith(PLACEHOLDER_PREFIX) && PLACEHOLDER_EXACT.test(m)) return m;
    count.n += 1;
    return placeholder(m.length);
  });
}
