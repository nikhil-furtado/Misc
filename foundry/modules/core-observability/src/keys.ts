// Which field names denote a credential. A value under such a name is replaced whole, whatever it looks like, and so
// is everything beneath it. Deliberately not "the name contains key": ordinary `*_key` fields (gate_key, model_key,
// storage_key, idempotency_key, a bare `key`) are data, and blanking them empties audit diffs. A real secret sitting
// under an innocent name is still caught by the value detectors and the learned-secret registry.

/** Names that are a credential on their own, as a whole word. */
const SECRET_WORDS = new Set([
  "secret", "secrets", "password", "passwd", "passphrase", "passcode", "credential", "credentials", "authorization",
  "apikey", "apisecret", "token", "jwt", "bearer", "cookie", "cookies", "ciphertext", "otp", "privatekey", "csrf", "xsrf",
]);

/**
 * Unambiguous stems, matched inside a word so that concatenated names (`dbpassword`, `PGPASSWORD`, `clientsecret`,
 * `sessionid`, `setcookie`) are credentials too. `token` is matched only at a word's end (`accesstoken`, `csrftoken`),
 * so `tokens` (a count) and `tokenizer` stay data.
 */
const SECRET_STEMS = ["password", "passwd", "passphrase", "passcode", "secret", "credential", "cookie", "privatekey", "privkey",
  "apikey", "accesskey", "sessionkey", "signingkey", "sessionid", "sessid", "csrf", "xsrf"] as const;
const NOT_SECRET = new Set(["secretary", "secretaries", "secretariat"]);

/** Abbreviations that are a credential only as the last word of a name (`DB_PASS`, `MYSQL_PWD`, `connect.sid`). */
const LAST_WORD_SECRETS = new Set(["pass", "pwd", "sid"]);

/** A credential only in company: `api_key`, `signing_key`, `auth_sig`, `priv_key`. */
const AMBIGUOUS_WORDS = new Set(["key", "keys", "sig", "signature", "auth", "id"]);

/** The words that turn an ambiguous word into a credential (`id` only after `session`). */
const KEY_QUALIFIERS = new Set(["api", "access", "refresh", "auth", "bearer", "client", "consumer", "private", "priv", "secret",
  "session", "signing", "encryption", "master", "root", "kek", "dek", "wrapped", "data", "hmac", "x", "license", "webhook"]);
const SIG_QUALIFIERS = new Set(["auth", "request", "webhook", "hmac", "x", "url"]);
const QUALIFIERS: Readonly<Record<string, ReadonlySet<string>>> = {
  key: KEY_QUALIFIERS, keys: KEY_QUALIFIERS, sig: SIG_QUALIFIERS, signature: SIG_QUALIFIERS,
  auth: new Set(["x", "basic", "http", "proxy"]), id: new Set(["session"]),
};

/** Words that name a credential when they are the whole label of a value in text (`key=...`, `?sig=...`, `auth: ...`). */
const BARE_TEXT_LABELS = new Set(["key", "sig", "signature", "auth", "sid", "pass", "pwd", "jwt", "otp"]);

const MAX_KEY_LENGTH = 256;

/** `apiKey`, `api_key`, `X-Api-Key`, `API_KEY` and `api key` all read as `["api", "key"]`. */
export function keyWords(key: string): string[] {
  return key
    .slice(0, MAX_KEY_LENGTH)
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .split(/[^A-Za-z0-9]+/)
    .filter((w) => w.length > 0)
    .map((w) => w.toLowerCase());
}

function secretWord(word: string, i: number, words: readonly string[]): boolean {
  if (SECRET_WORDS.has(word)) return true;
  if (NOT_SECRET.has(word)) return false;
  if (word.endsWith("token")) return true;
  if (SECRET_STEMS.some((stem) => word.includes(stem))) return true;
  if (LAST_WORD_SECRETS.has(word) && i === words.length - 1) return true;
  if (!AMBIGUOUS_WORDS.has(word) || i === 0) return false;
  return QUALIFIERS[word]?.has(words[i - 1] ?? "") === true;
}

/** A matcher built once per redactor: the default words plus an app's own (`extraKeys`, matched as whole words). */
export function sensitiveKeyMatcher(extraKeys: readonly string[] = []): (key: string) => boolean {
  const extra = new Set(extraKeys.flatMap((k) => [k.toLowerCase(), keyWords(k).join("")]).filter((k) => k.length > 0));
  return (key: string): boolean => {
    const words = keyWords(key);
    if (extra.size > 0 && (extra.has(words.join("")) || words.some((w) => extra.has(w)))) return true;
    return words.some((word, i) => secretWord(word, i, words));
  };
}

const defaultMatcher = sensitiveKeyMatcher();

/** Whether a value held under this field name is a credential whatever it looks like (default word list). */
export const isSensitiveKey = (key: string): boolean => defaultMatcher(key);

/**
 * Whether a label in text (`DB_PASSWORD=`, `"dbPassword":`, `?sid=`) names a credential: a credential field name, or
 * one of the short words that is a label only on its own (`key=`, `sig=`, `pass=`). `gate_key=` stays readable.
 */
export function isCredentialLabel(name: string): boolean {
  const words = keyWords(name);
  return (words.length === 1 && BARE_TEXT_LABELS.has(words[0] ?? "")) || defaultMatcher(name);
}
