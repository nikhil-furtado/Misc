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

/** Each remembered value with its label and the forms it takes in text. */
const known = new Map<string, { readonly label: string | null; readonly forms: readonly string[] }>();
let pattern: RegExp | null = null;
let version = 0;

const escapeRe = (s: string): string => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** A lone surrogate cannot be percent-encoded and would make every later pattern build throw. */
const ILL_FORMED = /[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/;

/**
 * The forms one value takes in text: itself; percent-encoded with upper- and lower-case hex (it may sit in a query);
 * form-encoded (spaces as `+`, as URLSearchParams writes a body or query), also in both cases; and JSON-escaped (a
 * value holding `"` or `\` inside JSON text, as an upstream body echoed into a message carries it).
 */
function forms(value: string): string[] {
  const lower = (s: string): string => s.replace(/%[0-9A-F]{2}/g, (m) => m.toLowerCase());
  const enc = encodeURIComponent(value);
  const form = new URLSearchParams([["v", value]]).toString().slice(2);
  const json = JSON.stringify(value).slice(1, -1);
  return [...new Set([value, enc, lower(enc), form, lower(form), json])];
}

/**
 * Remember a secret so it is replaced wherever it appears. Returns false (and remembers nothing) for a value shorter
 * than SECRET_MIN_LENGTH after trimming, longer than SECRET_MAX_LENGTH, not well-formed text (a lone surrogate), or
 * when SECRET_CAP values are already held.
 */
export function rememberSecret(value: string | null | undefined, opts: { label?: string } = {}): boolean {
  const v = typeof value === "string" ? value.trim() : "";
  if (v.length < SECRET_MIN_LENGTH || v.length > SECRET_MAX_LENGTH || ILL_FORMED.test(v)) return false;
  if (known.has(v)) return true;
  if (known.size >= SECRET_CAP) return false;
  let f: string[];
  try { f = forms(v); } catch { return false; }
  known.set(v, { label: typeof opts.label === "string" ? opts.label : null, forms: f });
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
  return [...known].map(([v, { label }]) => ({ label, length: v.length }));
}

/**
 * Variable names that hold a secret beyond the field-name rule: `SMTP_PASS`, `MYSQL_PWD`, `DB_PW`, `GH_PAT`, `STRIPE_KEY`,
 * and the same followed by rotation or environment suffixes (`DB_PASS_OLD`, `MYSQL_PWD_2`, `GH_PAT_V2`). Run-together
 * spellings (`DBPASS`, `MYSQLPWD`, `PWDHASH`, `DBPWD2`) are credential field names, so `isSensitiveKey` takes them.
 */
const ENV_SECRET_NAME =
  /(?:^|_)(?:PASS|PWD|PW|PSWD|PWORD|PAT|KEY|AUTH|SALT|PEPPER)(?:_(?:\d{1,9}|V\d{1,9}|OLD|NEW|PREV|PREVIOUS|NEXT|CURRENT|LIVE|TEST|PROD|DEV|STAGING|BACKUP|HASH|ENC|B64|PLAIN))*$/i;
/** Set by shells, never secrets: the working directory would otherwise blank every path under the app. */
const SHELL_NAMES = new Set(["PWD", "OLDPWD"]);

/**
 * Remember the values of secret-named variables from an env record the caller passes in (this module never reads
 * the environment itself). Without `names`, every variable whose name is a credential name (`*_PASSWORD`, `PGPASSWORD`,
 * `*_SECRET`, `*_TOKEN`, `AUTHTOKEN`, `*_KEY`, `*_PASS`, `*_PWD`, `*_PAT`, ...; not the shell's `PWD`, `OLDPWD`) is taken,
 * and for variables ending in URL, URI or DSN the password inside the URL. Returns how many values were remembered.
 */
export function rememberSecretsFromEnv(env: Readonly<Record<string, string | undefined>>, opts: { names?: readonly string[] } = {}): number {
  let n = 0;
  for (const [name, value] of Object.entries(env)) {
    if (typeof value !== "string" || (!opts.names && SHELL_NAMES.has(name))) continue;
    const named = opts.names ? opts.names.includes(name) : isSensitiveKey(name) || (name.length <= 256 && ENV_SECRET_NAME.test(name));
    if (named) { if (rememberSecret(value, { label: name })) n += 1; continue; }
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
  const all = [...new Set([...known.values()].flatMap((k) => k.forms))].sort((a, b) => b.length - a.length).map(escapeRe);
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
