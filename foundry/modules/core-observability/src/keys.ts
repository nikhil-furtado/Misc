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

/**
 * Abbreviations (`pass`, `pwd`, `pw`, `pswd`, `pword`, `sid`) are a credential only as the last word of a name, or when
 * every later word is a rotation, environment or encoding suffix (`DB_PASS`, `MYSQL_PWD_2`, `SMTP_PASS_PROD`, `pwdHash`,
 * `connect.sid`). Written as one word they count whatever the case: after a known prefix (`dbpass`, `MYSQLPWD`, `DBPWD2`,
 * `sessionsid`), `pwd` after anything, or with a suffix run on (`pwdhash`, `passold`). `pass_count`, `boarding_pass_id`,
 * `compass`, `bypass`, `passenger` and `passport` stay data.
 */
const SUFFIX = String.raw`\d{1,9}|v\d{1,9}|old|new|prev|previous|next|current|live|test|prod|dev|staging|backup|hash|enc|b64|plain`;
const ABBR_PREFIX = "db|admin|root|user|smtp|mail|mysql|pg|postgres|redis|ftp|sftp|ssh|sql|ldap|bind|proxy|app|api|master|sa|session|connect|login|auth";
const LAST_WORD_SECRET = new RegExp(`^(?:(?:${ABBR_PREFIX})?(?:pass|pwd|pw|pswd|pword|sid)|[a-z0-9]{0,12}pwd)(?:${SUFFIX})?$`);
const SUFFIX_WORD = new RegExp(`^(?:${SUFFIX})$`);

/** A credential only in company: `api_key`, `signing_key`, `auth_sig`, `priv_key`. */
const AMBIGUOUS_WORDS = new Set(["key", "keys", "sig", "signature", "auth", "id", "tokens"]);

/** The words that turn an ambiguous word into a credential (`id` only after `session`). */
const KEY_QUALIFIERS = new Set(["api", "access", "refresh", "auth", "bearer", "client", "consumer", "private", "priv", "secret",
  "session", "signing", "encryption", "master", "root", "kek", "dek", "wrapped", "data", "hmac", "x", "license", "webhook"]);
const SIG_QUALIFIERS = new Set(["auth", "request", "webhook", "hmac", "x", "url"]);
/** `access_tokens`, `refreshTokens`, `id_tokens` are credentials; `max_tokens`, `input_tokens` are counts. */
const TOKENS_QUALIFIERS = new Set(["api", "access", "refresh", "auth", "bearer", "client", "session", "id", "oauth", "csrf", "xsrf", "secret", "signing", "private",
  "github", "device"]);
const QUALIFIERS: Readonly<Record<string, ReadonlySet<string>>> = {
  key: KEY_QUALIFIERS, keys: KEY_QUALIFIERS, sig: SIG_QUALIFIERS, signature: SIG_QUALIFIERS, tokens: TOKENS_QUALIFIERS,
  auth: new Set(["x", "basic", "http", "proxy"]), id: new Set(["session"]),
};

/**
 * Qualifier and ambiguous word written as one word: `authkey`, `masterkey`, `encryptionkey`, `hmacsig`, `basicauth`.
 * Derived from the qualifier table so the split and run-together spellings can never disagree.
 */
const RUN_TOGETHER: ReadonlySet<string> = new Set(
  Object.entries(QUALIFIERS).flatMap(([word, qualifiers]) => [...qualifiers].map((q) => `${q}${word}`)),
);

/** Words that name a credential when they are the whole label of a value in text (`key=...`, `?sig=...`, `auth: ...`). */
const BARE_TEXT_LABELS = new Set(["key", "sig", "signature", "auth", "sid", "pass", "pwd", "jwt", "otp"]);

const MAX_KEY_LENGTH = 256;

/**
 * A fast refusal for text labels (every `name=` and `name:` in a line is asked): a credential name, its separators
 * removed, holds one of these. It is implied by the rules above (every secret word, stem, run-together form, last word,
 * ambiguous word and bare label contains one), so it only skips work; `isCredentialLabel` decides the rest.
 */
const MAY_NAME_CREDENTIAL = /pass|pw|pswd|secret|token|key|sig|auth|cred|cookie|sid|sessionid|otp|jwt|csrf|xsrf|bearer|cipher/i;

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
  if (RUN_TOGETHER.has(word)) return true;
  if (LAST_WORD_SECRET.test(word) && words.slice(i + 1).every((w) => SUFFIX_WORD.test(w))) return true;
  if (!AMBIGUOUS_WORDS.has(word) || i === 0) return false;
  return QUALIFIERS[word]?.has(words[i - 1] ?? "") === true;
}

/**
 * A stem split across words by camel case or a separator (`passPhrase`, `PassWord`, `pass_code`, `sessId`): the
 * words are joined and a stem counts when it spans at least one boundary (inside one word, `secretary` stays data).
 */
function stemAcrossWords(words: readonly string[]): boolean {
  if (words.length < 2) return false;
  const joined = words.join("");
  const bounds: number[] = [];
  let at = 0;
  for (const w of words.slice(0, -1)) bounds.push((at += w.length));
  return SECRET_STEMS.some((stem) => {
    for (let i = joined.indexOf(stem); i >= 0; i = joined.indexOf(stem, i + 1)) {
      if (bounds.some((b) => b > i && b < i + stem.length)) return true;
    }
    return false;
  });
}

/** An app's own credential words (`extraKeys`, matched as whole words or the whole name); undefined when there are none. */
export function extraKeyMatcher(extraKeys: readonly string[] = []): ((key: string) => boolean) | undefined {
  const extra = new Set(extraKeys.flatMap((k) => [k.toLowerCase(), keyWords(k).join("")]).filter((k) => k.length > 0));
  if (extra.size === 0) return undefined;
  return (key: string): boolean => {
    const words = keyWords(key);
    return extra.has(words.join("")) || words.some((w) => extra.has(w));
  };
}

function defaultMatcher(key: string): boolean {
  const words = keyWords(key);
  return words.some((word, i) => secretWord(word, i, words)) || stemAcrossWords(words);
}

/** A matcher built once per redactor: the default words plus an app's own (`extraKeys`). */
export function sensitiveKeyMatcher(extraKeys: readonly string[] = []): (key: string) => boolean {
  const extra = extraKeyMatcher(extraKeys);
  return extra ? (key: string): boolean => extra(key) || defaultMatcher(key) : defaultMatcher;
}

/** Whether a value held under this field name is a credential whatever it looks like (default word list). */
export const isSensitiveKey = (key: string): boolean => defaultMatcher(key);

/**
 * Whether a label in text (`DB_PASSWORD=`, `"dbPassword":`, `?sid=`) names a credential: a credential field name, or
 * one of the short words that is a label only on its own (`key=`, `sig=`, `pass=`). `gate_key=` stays readable.
 * `extra` is a redactor's own words (`extraKeys`), so `pan=` is a label wherever `pan` is a credential field.
 */
export function isCredentialLabel(name: string, extra?: (key: string) => boolean): boolean {
  if (extra?.(name) === true) return true;
  if (!MAY_NAME_CREDENTIAL.test(name.slice(0, MAX_KEY_LENGTH).replace(/[^A-Za-z0-9]+/g, ""))) return false;
  const words = keyWords(name);
  return (words.length === 1 && BARE_TEXT_LABELS.has(words[0] ?? "")) || defaultMatcher(name);
}
