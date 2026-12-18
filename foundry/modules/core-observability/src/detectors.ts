// The shape table: credential-shaped substrings, in order. It is data, not code, so an app adds its own shapes with
// `createRedactor({ detectors: [...DEFAULT_DETECTORS, mine] })`. Every pattern here runs in linear time on any input
// (no nested or adjacent ambiguous quantifiers); the bench test feeds each one adversarial input.

import { isCredentialLabel } from "./keys";

/**
 * One credential shape. `pattern` is matched globally. With `keepsLabel` the pattern captures the label in group 1
 * and the secret in group 2 and only group 2 is replaced, so `?api_key=[redacted:16chars]` still says which parameter
 * leaked. `accept` (given the secret part and, with `keepsLabel`, the label) can veto a match to keep prose readable.
 * With `pairs` (and `keepsLabel`) group 2 is a `name=value; name=value` list (a Cookie header): each value is replaced
 * and each name kept. With `valueEnd` (and `keepsLabel`) the pattern matches only the label (group 1), `acceptLabel`
 * decides on it before any value is read, and `valueEnd(text, from, label)` returns the index just past the value that
 * starts at `from`: a value with quotes, escapes or several words is read by one linear scan, never by a pattern.
 * `extra` (given to `accept` and `acceptLabel`) is the redactor's own credential words (`extraKeys`), if any.
 */
export interface Detector {
  readonly name: string;
  readonly pattern: RegExp;
  readonly keepsLabel?: boolean;
  readonly accept?: (secret: string, label: string, extra?: (key: string) => boolean) => boolean;
  readonly pairs?: boolean;
  readonly acceptLabel?: (label: string, extra?: (key: string) => boolean) => boolean;
  readonly valueEnd?: (text: string, from: number, label: string) => number;
}

/**
 * A name in text: any bounded run of name characters that starts where a name starts (the look-behind refuses a start
 * inside a run, so no two starts compete for the same characters). Whether it names a credential is decided by
 * `isCredentialLabel` on the whole name, so `JWT_SECRET_OLD=`, `DB_PASSWORD_2=` and `PASSWORD_HASH=` are labels and
 * `gate_key=` is not. A placeholder inside a name is part of it (`[redacted:21chars]-key=` is not a bare `key=`), so a
 * second pass reads the same name the first one did.
 */
const PLACEHOLDER_SRC = String.raw`\[redacted:\d{1,9}chars\]`;
const NAME = String.raw`(?<![A-Za-z0-9_.-]|${PLACEHOLDER_SRC})(?:[A-Za-z0-9_.-]|${PLACEHOLDER_SRC}){1,128}`;
/**
 * The separator after a label: an optional closing quote or bracket, `:`, `=` or `=>` (Ruby and PHP dumps), an optional
 * opening quote; a quote may be escaped (a JSON body held in a JSON string). No two quantifiers compete for the same
 * characters.
 */
const SEP = String.raw`(?:\\?["'\]])?[ \t]{0,8}(?:=>|[:=])[ \t]{0,8}(?:\\?["'])?`;

/** A header value up to the end of its line or of the JSON string holding it (an escaped quote does not end it). */
const HEADER_VALUE = String.raw`(?:[^\r\n"\\]|\\[^nrt\r\n]|"(?!,[ \t]{0,8}"|[}\]\r\n]|$))+`;
/** Auth scheme words kept in front of a redacted Authorization value. */
const AUTH_SCHEME = "(?:Bearer|Basic|Digest|Token|Key|ApiKey|Api-Key|Bot|JWT|DPoP|SSWS|Negotiate|NTLM|OAuth|MAC|HOBA|Mutual|AWS4-HMAC-SHA256)";
const COOKIE_VALUE = String.raw`(?:[^\r\n"\\]|\\[^nrt\r\n])+`;

/** A value that is only an auth scheme word is the label of a later detector's work, not a secret. */
const SCHEME_WORD = /^(?:bearer|basic|digest|token|key)$/i;
/** Plain words joined by hyphens or slashes, as in "Key decision-making" or "Basic understanding." */
const PROSE = /^[A-Za-z][a-z]*(?:[-/][A-Za-z][a-z]*)*[.:]*$/;
/** The parameter name inside a `?name=` label. */
const NAME_IN = new RegExp(`(?:[A-Za-z0-9_.-]|${PLACEHOLDER_SRC})+`);
const nameIn = (label: string): string => NAME_IN.exec(label)?.[0] ?? "";
const QUERY_ONLY = new Set(["code", "pair", "state_token"]);
/** Header names with their own detectors above, which redact to the line end: the general label leaves them alone. */
const HEADER_LABELS = new Set(["authorization", "proxy-authorization", "cookie", "set-cookie"]);

/**
 * The start of the next `name=` or `name:` pair (`name =>` too: its `=` is enough), which ends a value of several words. The name may hold
 * placeholders (a later detector redacts `<hex>=1`'s name), so a second pass stops where the first one did.
 */
const NEXT_PAIR = new RegExp(String.raw`(?:[A-Za-z0-9_.-]|${PLACEHOLDER_SRC}){1,128}\\?["'\]]?[ \t]{0,8}[:=]`, "y");
/** How far an unquoted value may run over further words of its line (its first word is always taken whole). */
const MULTI_WORD_MAX = 4096;

/** The end of a quoted value: the matching quote, honouring backslash escapes (one level deeper when `nested`). */
function quotedEnd(text: string, from: number, quote: string, nested: boolean): number {
  const n = text.length;
  let i = from;
  let innerEscape = false;
  while (i < n) {
    const c = text[i];
    if (c === "\r" || c === "\n") return i;
    if (!nested) {
      if (c === quote) return i;
      i += c === "\\" && text[i + 1] !== "\r" && text[i + 1] !== "\n" ? 2 : 1;
      continue;
    }
    // Inside a JSON string: `\"` is the inner string's quote, `\\` an inner backslash, a bare `"` ends the outer string.
    if (c === '"') return i;
    const escaped = c === "\\" && i + 1 < n && text[i + 1] !== "\r" && text[i + 1] !== "\n";
    const d = escaped ? text[i + 1] : c;
    if (innerEscape) innerEscape = false;
    else if (escaped && d === quote) return i;
    else if (d === "\\") innerEscape = true;
    i += escaped ? 2 : 1;
  }
  return n;
}

/**
 * Whether a quote before `at` can close the JSON string holding a value: the text ends, a line ends, or (after blanks)
 * `,`, `}`, `]`, `:` or an escaped line break follows. A quote inside a raw value (`pw=a"bc`) does not end it.
 */
function closesString(text: string, at: number): boolean {
  let k = at;
  while (k < text.length && k < at + 8 && isBlank(text[k])) k += 1;
  const c = text[k];
  return c === undefined || c === "\r" || c === "\n" || c === "," || c === "}" || c === "]" || c === ":" ||
    (c === "\\" && (text[k + 1] === "n" || text[k + 1] === "r" || text[k + 1] === '"'));
}

const PLACEHOLDER_AT = /\[redacted:\d{1,9}chars\]/y;
const isBlank = (c: string | undefined): boolean => c === " " || c === "\t" || c === "\f" || c === "\v";

/**
 * Where the value after a credential label ends. Quoted: at the matching unescaped quote (or the line end). Unquoted:
 * after a query label (`?pwd=`) at `&`, `#` or whitespace; after a quoted JSON key (`"password": 12345`) at `,`, `}`,
 * `]` or whitespace; otherwise the first word whole and the further words of its line, up to the next `name=` pair, a
 * quote, or MULTI_WORD_MAX characters, so `passphrase=blue monkey river` goes whole and `password=x user=y` keeps `y`.
 */
function labelledValueEnd(text: string, from: number, label: string): number {
  const last = label[label.length - 1];
  if (last === '"' || last === "'") return quotedEnd(text, from, last, last === '"' && label[label.length - 2] === "\\");
  const lead = text[from - label.length - 1];
  const query = lead === "?" || lead === "&" || lead === "#" || lead === ";";
  const jsonKey = /["'][ \t]*[:=]/.test(label);
  const n = text.length;
  // A value that is empty or starts with a placeholder (the cookie detector's work) ends at `; `, so `sid=; Max-Age=0`
  // and `sid=[redacted:9chars]; Secure; HttpOnly` keep their attributes and a second pass reads what the first did.
  PLACEHOLDER_AT.lastIndex = from;
  const attrs = text[from] === ";" || PLACEHOLDER_AT.test(text);
  const stops = (i: number): boolean => {
    const c = text[i];
    return c === "\r" || c === "\n" || (c === '"' && closesString(text, i + 1)) || (c === "\\" && text[i + 1] === '"' && closesString(text, i + 2)) ||
      (query && (c === "&" || c === "#")) || (jsonKey && (c === "," || c === "}" || c === "]")) ||
      (attrs && c === ";" && (i + 1 >= n || isBlank(text[i + 1]) || text[i + 1] === "\r" || text[i + 1] === "\n"));
  };
  let i = from;
  while (i < n && !stops(i) && !isBlank(text[i])) {
    PLACEHOLDER_AT.lastIndex = i;
    i = text[i] === "[" && PLACEHOLDER_AT.test(text) ? PLACEHOLDER_AT.lastIndex : i + 1; // its `]` ends no JSON value
  }
  if (query || jsonKey) return i;
  let end = i;
  const limit = from + MULTI_WORD_MAX;
  while (i < n && i < limit && !stops(i)) {
    if (isBlank(text[i])) {
      let k = i;
      while (k < n && isBlank(text[k])) k += 1;
      NEXT_PAIR.lastIndex = k;
      if (k >= n || stops(k) || NEXT_PAIR.test(text)) break;
      i = k;
    }
    while (i < n && !stops(i) && !isBlank(text[i])) i += 1;
    end = i;
  }
  return end;
}

export const DEFAULT_DETECTORS: readonly Detector[] = [
  // The body may hold escaped line breaks (`\\n`, `\\\\n`): a PEM inside JSON or a quoted .env value. An OpenPGP armored
  // key ends its armor lines with `KEY BLOCK`, may carry `Version:`/`Comment:` header lines (a path's backslash too) and
  // runs past 8 KB for an rsa4096 key with subkeys: the body bound is 64 KB, still one linear scan.
  {
    name: "private-key-block",
    pattern: new RegExp(String.raw`-----BEGIN [A-Z ]{0,40}PRIVATE KEY(?: BLOCK)?-----(?:(?:\s|\\{1,3}[rn]){1,6}(?:Version|Comment|Hash|Charset|MessageID): (?:[^\r\n\\]|\\(?![rn])){0,256}){0,8}` +
      String.raw`(?:[A-Za-z0-9+/=\s]|\\{1,3}[rn]){0,65536}(?:-----END [A-Z ]{0,40}PRIVATE KEY(?: BLOCK)?-----)?`, "g"),
  },
  // user:password@ inside a URL authority (the user may be empty: redis://:password@host); the user stays, the password
  // goes. A user never holds `[`, so a redacted token-as-user (`//[redacted:40chars]@`) is not read as `user:password`.
  { name: "url-userinfo", pattern: /(\/\/[^/\s:@[]{0,256}:)([^/\s@]{1,512})(?=@)/g, keepsLabel: true },
  { name: "bearer", pattern: /(\bBearer\s{1,8})([A-Za-z0-9._~+/=:-]{8,})/gi, keepsLabel: true },
  {
    name: "basic-or-key-scheme",
    pattern: /(\b(?:Basic|Key)\s{1,8})([A-Za-z0-9._~+/=:-]{12,})/g,
    keepsLabel: true,
    accept: (secret) => !PROSE.test(secret),
  },
  // A credential named by a query or fragment parameter: the likeliest single leak path (a provider echoing its URL).
  {
    name: "url-query-credential",
    // No backslash in the value: in an escaped JSON string it belongs to the escape (`?pwd=abcd\"`), not to the value.
    pattern: /([?&#;][A-Za-z0-9_.\-[\]]{1,64}=)([^\s&#"'<>\\]{4,})/g,
    keepsLabel: true,
    accept: (_secret, label, extra) => isCredentialLabel(nameIn(label), extra) || QUERY_ONLY.has(nameIn(label).toLowerCase()),
  },
  // An Authorization header's whole value: `Token ...`, `Digest username="...", response="..."`, an unknown scheme or a
  // bare token. Only a known scheme word is kept; everything else up to the end of the line (or of the JSON string
  // holding it) goes, so a token followed by prose, or a scheme this table does not know, cannot slip through.
  {
    name: "authorization-header",
    pattern: new RegExp(String.raw`((?<![A-Za-z0-9_-])(?:proxy-)?authorization${SEP}(?:${AUTH_SCHEME}[ \t]{1,8})?)(${HEADER_VALUE})`, "gi"),
    keepsLabel: true,
  },
  // `Cookie: session=...; csrftoken=...` and `Set-Cookie: sid=...; Path=/`: every value goes, the names stay.
  {
    name: "cookie-header",
    pattern: new RegExp(String.raw`((?<![A-Za-z0-9_-])(?:set-)?cookie${SEP})(${COOKIE_VALUE})`, "gi"),
    keepsLabel: true,
    pairs: true,
  },
  // `api_key=...`, `DB_PASSWORD=...`, `JWT_SECRET_OLD=...`, `"dbPassword": "..."`, `{\\"client_secret\\":\\"...\\"}`.
  {
    name: "labelled-credential",
    pattern: new RegExp(String.raw`(${NAME}${SEP})`, "g"),
    keepsLabel: true,
    acceptLabel: (label, extra) => !HEADER_LABELS.has(nameIn(label).toLowerCase()) && isCredentialLabel(nameIn(label), extra),
    accept: (secret) => !SCHEME_WORD.test(secret),
    valueEnd: labelledValueEnd,
  },
  { name: "provider-sk", pattern: /\bsk-[A-Za-z0-9_-]{8,}/g },
  { name: "provider-google", pattern: /\bAIza[0-9A-Za-z_-]{30,}/g },
  { name: "provider-access-key-id", pattern: /\b(?:AKIA|ASIA)[0-9A-Z]{16}\b/g },
  { name: "provider-repo-token", pattern: /\b(?:gh[pousr]_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,})/g },
  { name: "provider-chat-token", pattern: /\bxox[abposr]-[A-Za-z0-9-]{10,}/g },
  { name: "provider-webhook-secret", pattern: /\bwhsec_[A-Za-z0-9+/=_-]{10,}/g },
  { name: "bot-token", pattern: /\b\d{6,12}:[A-Za-z0-9_-]{30,}/g },
  // The look-behind (not `\b`) refuses a start inside a token run: `-` is in the class but is not a word character, so
  // `\beyJ` would start again at every `eyJ` of `eyJ-eyJ-eyJ-...`, each start scanning the rest of the run (quadratic).
  { name: "jwt", pattern: /(?<![A-Za-z0-9_-])eyJ[A-Za-z0-9_-]{6,}\.[A-Za-z0-9_-]{6,}\.[A-Za-z0-9_-]{4,}/g },
  { name: "prefixed-token", pattern: /\b(?:sk|pk|rk|ak|api|tok|key)[-_][A-Za-z0-9_-]{16,}/gi, accept: (s) => /[0-9]/.test(s) },
  // Digest length and up; catches all-numeric hex that the entropy rule misses.
  { name: "hex-blob", pattern: /\b[0-9a-fA-F]{32,}\b/g },
  // The general case: 20+ characters of a token alphabet with both letters and digits. `-`, `/` and `.` are not in
  // the run, so ISO timestamps, UUIDs, URL paths and dotted identifiers stay readable.
  // It never starts on the letter of an escape (`\\n` in JSON text; `DOMAIN\\<token>` is still read whole) nor takes the
  // `=` of `=>`, so a second pass sees both.
  { name: "high-entropy", pattern: /(?:(?<!(?:^|[^\\])\\)|(?![nrtbfu]))[A-Za-z0-9_]{20,}(?:={1,2}(?![=>\w]))?/g, accept: (s) => /[0-9]/.test(s) && /[A-Za-z]/.test(s) },
];

/** Personal details, applied only when a redactor is made with `personal: true` (reports meant to be pasted). */
export const PERSONAL_DETECTORS: readonly { readonly name: string; readonly pattern: RegExp; readonly by: string }[] = [
  { name: "email", pattern: /[A-Za-z0-9._%+-]{1,64}@[A-Za-z0-9-]{1,63}(?:\.[A-Za-z0-9-]{1,63}){0,8}\.[A-Za-z]{2,24}/g, by: "[email]" },
  { name: "ipv4", pattern: /\b(?!127\.0\.0\.1\b)(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)(?:\.(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)){3}\b/g, by: "[ip]" },
  { name: "home-path", pattern: /([A-Za-z]:\\{1,2}Users\\{1,2}|\/(?:Users|home)\/)(?!\[user\])[^\\/\s"']{1,128}/gi, by: "$1[user]" },
];

/** A detector table must be global regexes; a non-global pattern would replace only its first match. */
export function normalizeDetectors(list: readonly Detector[]): readonly Detector[] {
  return list.map((d) => (d.pattern.flags.includes("g") ? d : { ...d, pattern: new RegExp(d.pattern.source, `${d.pattern.flags}g`) }));
}
