// One redaction engine for logs, error reports, error-tracker scrubbing, audit diffs and API responses.
import { DEFAULT_DETECTORS, normalizeDetectors, type Detector } from "./detectors";
import { extraKeyMatcher, sensitiveKeyMatcher } from "./keys";
import { redactTextCounted, walkRedact, type JsonValue, type WalkOptions } from "./walk";

export interface RedactorOptions {
  /** The shape table, in order. Default DEFAULT_DETECTORS; extend it, do not replace it, unless you mean to. */
  readonly detectors?: readonly Detector[];
  /** Extra words that denote a credential in this app (`["pan", "otp_seed"]`): field names and text labels (`pan=...`). */
  readonly extraKeys?: readonly string[];
  /** Also replace email addresses, non-loopback IPv4 addresses and home-folder user names (reports to paste). */
  readonly personal?: boolean;
  /** Use the remembered-secret registry (default true). */
  readonly learned?: boolean;
  /** Errors as "full" (message, stack, own properties; default) or "summary" (name, code, reference, cause chain). */
  readonly errors?: "full" | "summary";
  /** Keep stack frames of errors (default: true in full mode, false in summary mode). */
  readonly stacks?: boolean;
  readonly maxDepth?: number;
  readonly maxEntries?: number;
  readonly maxStringLength?: number;
  readonly maxNodes?: number;
  /** Total characters of strings and keys in one redacted value (default 262,144); past it, strings become "[budget]". */
  readonly maxChars?: number;
}

export interface Redactor {
  /** A string with every remembered secret and credential shape replaced by `[redacted:Nchars]`. */
  text(s: string): string;
  /** A redacted, JSON-safe copy of any value. */
  deep(value: unknown): JsonValue;
  /** `deep` plus the number of replacements: zero is a claim, not a default. */
  counted(value: unknown): { value: JsonValue; redactions: number };
  isSensitiveKey(key: string): boolean;
}

export function createRedactor(opts: RedactorOptions = {}): Redactor {
  const errors = opts.errors ?? "full";
  const isSensitiveKey = sensitiveKeyMatcher(opts.extraKeys ?? []);
  const o: WalkOptions = {
    detectors: normalizeDetectors(opts.detectors ?? DEFAULT_DETECTORS),
    learned: opts.learned ?? true,
    personal: opts.personal ?? false,
    extraLabel: extraKeyMatcher(opts.extraKeys ?? []),
    isSensitiveKey,
    errors,
    stacks: opts.stacks ?? errors === "full",
    maxDepth: positive(opts.maxDepth, 12),
    maxEntries: positive(opts.maxEntries, 1000),
    maxStringLength: positive(opts.maxStringLength, 16_384),
    maxNodes: positive(opts.maxNodes, 20_000),
    maxChars: positive(opts.maxChars, 262_144),
  };
  return {
    text: (s) => redactTextCounted(String(s), o).value,
    deep: (value) => walkRedact(value, o).value,
    counted: (value) => walkRedact(value, o),
    isSensitiveKey,
  };
}

function positive(v: number | undefined, fallback: number): number {
  return v !== undefined && Number.isInteger(v) && v > 0 ? v : fallback;
}

const defaultRedactor = createRedactor();

/** The default redactor's text pass. */
export const redactText = (s: string, opts?: RedactorOptions): string => (opts ? createRedactor(opts) : defaultRedactor).text(s);

/** The default redactor's structural walk: Errors (with causes), Maps, Sets and cycles included. */
export const redactDeep = (value: unknown, opts?: RedactorOptions): JsonValue => (opts ? createRedactor(opts) : defaultRedactor).deep(value);

/** True when redacting would change `value`: call it on an already-redacted payload to assert the layer held. */
export const containsCredentialShape = (value: unknown): boolean => defaultRedactor.counted(value).redactions > 0;
