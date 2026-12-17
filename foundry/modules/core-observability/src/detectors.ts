// The shape table: credential-shaped substrings, in order. It is data, not code, so an app adds its own shapes with
// `createRedactor({ detectors: [...DEFAULT_DETECTORS, mine] })`. Every pattern here runs in linear time on any input
// (no nested or adjacent ambiguous quantifiers); the bench test feeds each one adversarial input.

import { isCredentialLabel } from "./keys";

/**
 * One credential shape. `pattern` is matched globally. With `keepsLabel` the pattern captures the label in group 1
 * and the secret in group 2 and only group 2 is replaced, so `?api_key=[redacted:16chars]` still says which parameter
 * leaked. `accept` (given the secret part and, with `keepsLabel`, the label) can veto a match to keep prose readable.
 * With `pairs` (and `keepsLabel`) group 2 is a `name=value; name=value` list (a Cookie header): each value is replaced
 * and each name kept.
 */
export interface Detector {
  readonly name: string;
  readonly pattern: RegExp;
  readonly keepsLabel?: boolean;
  readonly accept?: (secret: string, label: string) => boolean;
  readonly pairs?: boolean;
}

/**
 * The last word of a label that may name a credential. A label may end a compound name (`DB_PASSWORD`, `dbPassword`,
 * `AWS_SECRET_ACCESS_KEY`, `connect.sid`): the name before it is a bounded, lazy run that starts only where a name
 * starts (the look-behind refuses a start inside a run, so no two starts compete for the same characters), and the
 * whole name is then judged by `isCredentialLabel`, so `gate_key=` stays readable.
 */
const LABEL_TAIL =
  "(?:password|passwd|passphrase|passcode|pass|pwd|secret|token|key|sig|signature|auth|authorization|credentials?|" +
  "cookie|sid|id|otp|jwt|csrf|xsrf)";
const LABEL = String.raw`(?<![A-Za-z0-9_.-])[A-Za-z0-9_.-]{0,48}?${LABEL_TAIL}`;
/** The separator after a label: no two quantifiers compete for the same characters. */
const SEP = String.raw`["'\]]?[ \t]{0,8}[:=][ \t]{0,8}["']?`;

/** The value after such a label, in each form a log carries it. */
const LABELLED_VALUE = String.raw`[^\s"'&,;)\]}]{6,}`;
/** A header value up to the end of its line or of the JSON string holding it (an escaped quote does not end it). */
const HEADER_VALUE = String.raw`(?:[^\r\n"\\]|\\[^nrt\r\n]|"(?!,[ \t]{0,8}"|[}\]\r\n]|$)){4,2048}`;
/** Auth scheme words kept in front of a redacted Authorization value. */
const AUTH_SCHEME = "(?:Bearer|Basic|Digest|Token|Key|ApiKey|Api-Key|Bot|JWT|DPoP|SSWS|Negotiate|NTLM|OAuth|MAC|HOBA|Mutual|AWS4-HMAC-SHA256)";
const COOKIE_VALUE = String.raw`(?:[^\r\n"\\]|\\[^nrt\r\n]){1,4096}`;

/** A value that is only an auth scheme word is the label of a later detector's work, not a secret. */
const SCHEME_WORD = /^(?:bearer|basic|digest|token|key)$/i;
/** Plain words joined by hyphens or slashes, as in "Key decision-making" or "Basic understanding." */
const PROSE = /^[A-Za-z][a-z]*(?:[-/][A-Za-z][a-z]*)*[.:]*$/;
/** The parameter name inside a `?name=` label. */
const nameIn = (label: string): string => /[A-Za-z0-9_.-]+/.exec(label)?.[0] ?? "";
const QUERY_ONLY = new Set(["code", "pair", "state_token"]);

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
    pattern: /([?&#;][A-Za-z0-9_.\-[\]]{1,64}=)([^\s&#"'<>]{4,})/g,
    keepsLabel: true,
    accept: (_secret, label) => isCredentialLabel(nameIn(label)) || QUERY_ONLY.has(nameIn(label).toLowerCase()),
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
  // `api_key=...`, `DB_PASSWORD=...`, `"dbPassword": "..."`, `X-Api-Key: ...`.
  {
    name: "labelled-credential",
    pattern: new RegExp(String.raw`(${LABEL}${SEP})(${LABELLED_VALUE})`, "gi"),
    keepsLabel: true,
    accept: (secret, label) => !SCHEME_WORD.test(secret) && isCredentialLabel(nameIn(label)),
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
