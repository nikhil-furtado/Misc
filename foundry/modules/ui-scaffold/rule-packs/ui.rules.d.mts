// Types of ui.rules.mjs, for TypeScript callers (an app's architecture test).

export type Severity = "error" | "warning" | "off";

export interface UiRuleOptions {
  /**
   * The UI barrel specifier. Outside the primitives directory, any import that resolves inside it past its index is a
   * violation: the alias form (`<barrel>/button`), a relative path, a root-relative or src-rooted path, and require().
   */
  barrel?: string;
  /** The primitives directory (posix, relative to the scanned root, ending in "/"). */
  primitivesDir?: string;
  /** Globs of token files where raw colour literals are allowed. */
  tokensGlob?: readonly string[];
  /** Globs where a spinner is allowed (unknown durations only). Default: the primitives directory. */
  allowSpinnerIn?: readonly string[];
  /** Patterns that mean "a spinner". */
  spinners?: readonly RegExp[];
  /** Components that show a status and must carry a label, an icon or children. */
  statusComponents?: readonly string[];
  /** Components defined only in the primitives directory. */
  singlePrimitives?: readonly string[];
  /** Patterns of requirement ids banned from text a person reads. */
  requirementIds?: readonly RegExp[];
  /** Retired or internal words banned from text a person reads, with the word to say instead. */
  bannedText?: readonly (string | { text: string; say: string })[];
  /** Per-rule severity; "off" disables a rule. */
  severity?: Readonly<Record<string, Severity>>;
  /** Globs the text rules (requirement ids, banned vocabulary) skip. Default: test and spec files, test folders, specimens. */
  textIgnore?: readonly string[];
  /** Globs of paths never scanned. */
  ignore?: readonly string[];
}

export interface Hit {
  line: number;
  message: string;
}

export interface RuleInput {
  path: string;
  text: string;
  code: string;
  strings: { line: number; text: string }[];
}

export interface Rule {
  id: string;
  severity: Severity;
  applies: (path: string) => boolean;
  check: (input: RuleInput) => Hit[];
}

export interface RulePack {
  id: string;
  ignore: readonly string[];
  rules: Rule[];
}

export interface Violation {
  rule: string;
  file: string;
  line: number;
  message: string;
  severity: Severity;
}

export declare const RULES: readonly { id: string; code: string; rule: string }[];
export declare function uiRules(options?: UiRuleOptions): RulePack;
export declare function runRules(pack: RulePack, files: readonly { path: string; text: string }[]): Violation[];
export declare function lex(text: string, css?: boolean): { code: string; strings: { line: number; text: string }[]; comments: { line: number; text: string }[] };
export declare function hasErrors(violations: readonly Violation[]): boolean;
export declare function formatViolations(violations: readonly Violation[]): string;
