// The shape table: credential-shaped substrings, in order. It is data, not code, so an app adds its own shapes with
// `createRedactor({ detectors: [...DEFAULT_DETECTORS, mine] })`. Every pattern here runs in linear time on any input
// (no nested or adjacent ambiguous quantifiers); the bench test feeds each one adversarial input.

/**
 * One credential shape. `pattern` is matched globally. With `keepsLabel` the pattern captures the label in group 1
 * and the secret in group 2 and only group 2 is replaced, so `?api_key=[redacted:16chars]` still says which parameter
 * leaked. `accept` (given the secret part) can veto a match to keep prose readable.
 */
export interface Detector {
  readonly name: string;
  readonly pattern: RegExp;
  readonly keepsLabel?: boolean;
  readonly accept?: (secret: string) => boolean;
}

/** Words that mean "what follows is a credential" in prose, JSON, query strings and header dumps. */
export const CREDENTIAL_LABEL =
  "(?:api[-_]?key|access[-_]?token|refresh[-_]?token|id[-_]?token|auth[-_]?token|client[-_]?secret|private[-_]?key|" +
  "secret[-_]?key|session[-_]?key|session[-_]?id|x-api-key|apikey|authorization|password|passwd|passphrase|" +
  "credential|signature|token|secret|key|sig|otp)";

/** The value after such a label, in each form a log carries it. */
const LABELLED_VALUE = String.raw`[^\s"'&,;)\]}]{6,}`;

/** A value that is only an auth scheme word is the label of a later detector's work, not a secret. */
const SCHEME_WORD = /^(?:bearer|basic|digest|token|key)$/i;
/** Plain words joined by hyphens or slashes, as in "Key decision-making" or "Basic understanding." */
const PROSE = /^[A-Za-z][a-z]*(?:[-/][A-Za-z][a-z]*)*[.:]*$/;

export const DEFAULT_DETECTORS: readonly Detector[] = [
  { name: "private-key-block", pattern: /-----BEGIN [A-Z ]{0,40}PRIVATE KEY-----[A-Za-z0-9+/=\s]{0,8192}(?:-----END [A-Z ]{0,40}PRIVATE KEY-----)?/g },
  // user:password@ inside a URL authority; the user name stays, the password goes.
  { name: "url-userinfo", pattern: /(\/\/[^/\s:@]{1,256}:)([^/\s@]{1,512})(?=@)/g, keepsLabel: true },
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
    pattern: new RegExp(String.raw`([?&#](?:${CREDENTIAL_LABEL}|code|pair)=)([^\s&#"'<>]{4,})`, "gi"),
    keepsLabel: true,
  },
  // `api_key=...`, `"token": "..."`, `X-Api-Key: ...`. The separator is written so that no two quantifiers compete
  // for the same characters (a `\s*["']?\s*` run is quadratic on a label followed by a long run of spaces).
  {
    name: "labelled-credential",
    pattern: new RegExp(String.raw`(\b${CREDENTIAL_LABEL}["']?[ \t]{0,8}[:=][ \t]{0,8}["']?)(${LABELLED_VALUE})`, "gi"),
    keepsLabel: true,
    accept: (secret) => !SCHEME_WORD.test(secret),
  },
  { name: "provider-sk", pattern: /\bsk-[A-Za-z0-9_-]{8,}/g },
  { name: "provider-google", pattern: /\bAIza[0-9A-Za-z_-]{30,}/g },
  { name: "provider-access-key-id", pattern: /\b(?:AKIA|ASIA)[0-9A-Z]{16}\b/g },
  { name: "provider-repo-token", pattern: /\b(?:gh[pousr]_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,})/g },
  { name: "provider-chat-token", pattern: /\bxox[abposr]-[A-Za-z0-9-]{10,}/g },
  { name: "provider-webhook-secret", pattern: /\bwhsec_[A-Za-z0-9+/=_-]{10,}/g },
  { name: "bot-token", pattern: /\b\d{6,12}:[A-Za-z0-9_-]{30,}/g },
  { name: "jwt", pattern: /\beyJ[A-Za-z0-9_-]{6,}\.[A-Za-z0-9_-]{6,}\.[A-Za-z0-9_-]{4,}/g },
  { name: "prefixed-token", pattern: /\b(?:sk|pk|rk|ak|api|tok|key)[-_][A-Za-z0-9_-]{16,}/gi, accept: (s) => /[0-9]/.test(s) },
  // Digest length and up; catches all-numeric hex that the entropy rule misses.
  { name: "hex-blob", pattern: /\b[0-9a-fA-F]{32,}\b/g },
  // The general case: 20+ characters of a token alphabet with both letters and digits. `-`, `/` and `.` are not in
  // the run, so ISO timestamps, UUIDs, URL paths and dotted identifiers stay readable.
  { name: "high-entropy", pattern: /[A-Za-z0-9_]{20,}={0,2}/g, accept: (s) => /[0-9]/.test(s) && /[A-Za-z]/.test(s) },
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
