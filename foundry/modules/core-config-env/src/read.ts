// Reading one spec against one source: at most one problem per variable, a value or undefined for each, never a throw.
// Pure apart from two process-wide effects that are the point: secrets go into the logger's redaction registry, and an
// ephemeral secret is made (and warned about) once per process.
import { rememberSecret, type Logger } from "../../core-observability/src/index";
import type { AppEnv, EnvSource, EnvSpec, FieldSpec, ParserLike } from "./fields";
import { isCommittedDevValue, isPlaceholder, present, unusable, weakSecret, type EnvProblem } from "./checks";
import { ephemeralSecret, unlearnable } from "./secrets";

export interface ReadContext {
  readonly appEnv: AppEnv;
  readonly strict: boolean;
  readonly denylist?: readonly string[];
  readonly logger?: Logger;
}

const TRUE = ["true", "1", "yes", "on"];
const FALSE = ["false", "0", "no", "off"];
const NO_PLACEHOLDER_CHECK = new Set(["int", "bool", "enum"]);
type Parsed = { ok: true; value: unknown } | { ok: false; why: string };

/** A base64 or base64url key's bytes (one alphabet, padding only to a multiple of four), or null. */
function keyBytes(v: string): string | null {
  const body = v.replace(/={1,2}$/, "");
  if ((!/^[A-Za-z0-9+/]*$/.test(body) && !/^[A-Za-z0-9_-]*$/.test(body)) || (v !== body && v.length % 4 !== 0)) return null;
  try { return atob(body.replace(/-/g, "+").replace(/_/g, "/")); } catch { return null; } // a dangling character throws
}
/** A key on the denylist in any spelling (base64url, unpadded): bytes are compared, not text. */
const listedKey = (v: string, list: readonly string[] = [], k = keyBytes(v)): boolean => k !== null && list.some((d) => keyBytes(d.trim()) === k);

/** Percent-decoded; a bad escape stays as written and the rest is still decoded, so it never switches a judgement off. */
const decode = (s: string): string => { try { return decodeURIComponent(s); } catch { return s.replace(/%([0-9a-f]{2})/gi, (_, h: string) => String.fromCharCode(parseInt(h, 16))); } };
/** A URL's user, password (or `password` query parameter) and host, decoded; null when it does not parse. For redaction and judgement. */
const credentials = (v: string, u = URL.parse(v)) => u && { user: decode(u.username), password: u.password ? decode(u.password) : u.searchParams.get("password") ?? "", host: u.hostname };
const TEMPLATE_PART = /^(?:user(?:name)?|host(?:name)?)$/i;

/** A kind's own weakness: a listed or one-byte key; a postgres URL's weak password (placeholder, committed, its user, short) or template. */
function kindWeakness(v: string, f: FieldSpec, denylist?: readonly string[]): string | null {
  if (f.kind === "base64Key") return listedKey(v, denylist) ? "holds a committed development value" : new Set(keyBytes(v)).size === 1 ? "decodes to one repeated byte, a placeholder" : null;
  const c = f.kind === "postgresUrl" ? credentials(v) : null;
  if (c === null) return null;
  const p = c.password.trim();
  if (p !== "" && (isPlaceholder(p) || isCommittedDevValue(p, denylist) || p.toLowerCase() === c.user.trim().toLowerCase())) return "has a placeholder, a committed development value or its user name as its password";
  if (p !== "" && [...p].length < 8) return "has a password under 8 characters";
  return TEMPLATE_PART.test(c.user) && TEMPLATE_PART.test(c.host) ? "has a template's user and host (a placeholder)" : null;
}

function parseUrl(v: string, f: FieldSpec, ctx: ReadContext): Parsed {
  const u = URL.parse(v);
  if (u === null) return { ok: false, why: "is not a URL" };
  if (u.protocol !== "https:" && u.protocol !== "http:") return { ok: false, why: "is not an http(s) URL" };
  if (u.username !== "" || u.password !== "" || u.search !== "" || u.hash !== "") return { ok: false, why: "must not carry credentials, a query or a fragment" };
  if (u.protocol !== "https:" && (f.https === true || (f.https === "production" && ctx.strict))) return { ok: false, why: `must be https${f.https === true ? "" : ` in ${ctx.appEnv}`}` };
  return { ok: true, value: `${u.origin}${u.pathname.replace(/\/+$/, "")}` };
}

function parse(v: string, f: FieldSpec, ctx: ReadContext): Parsed {
  switch (f.kind ?? (f.secret ? "secret" : "string")) {
    case "int": {
      const n = /^-?\d{1,15}$/.test(v) ? Number(v) : NaN;
      if (!Number.isSafeInteger(n)) return { ok: false, why: "is not an integer" };
      if ((f.min !== undefined && n < f.min) || (f.max !== undefined && n > f.max)) return { ok: false, why: `is outside ${f.min ?? "-inf"}..${f.max ?? "inf"}` };
      return { ok: true, value: n };
    }
    case "bool": {
      const b = v.toLowerCase();
      if (TRUE.includes(b)) return { ok: true, value: true };
      if (FALSE.includes(b)) return { ok: true, value: false };
      return { ok: false, why: `is not a boolean (${[...TRUE, ...FALSE].join("|")})` };
    }
    case "enum":
      return (f.values ?? []).includes(v) ? { ok: true, value: v } : { ok: false, why: `is not one of ${(f.values ?? []).join(", ")}` };
    case "url":
      return parseUrl(v, f, ctx);
    case "postgresUrl":
      if (!/^postgres(?:ql)?:\/\//i.test(v)) return { ok: false, why: "does not start with postgres:// or postgresql://" };
      return URL.canParse(v) ? { ok: true, value: v } : { ok: false, why: "is not a URL" };
    case "base64Key": {
      const n = keyBytes(v)?.length;
      if (n === undefined) return { ok: false, why: "is not base64" };
      return n === f.bytes ? { ok: true, value: v } : { ok: false, why: `decodes to ${n} bytes, expected ${f.bytes ?? "?"}` };
    }
    case "custom": {
      const r = ((): ReturnType<ParserLike<unknown>["safeParse"]> | undefined => { try { return f.parser?.safeParse(v); } catch { return undefined; } })();
      return r?.success === true ? { ok: true, value: r.data } : { ok: false, why: "does not pass its schema" };
    }
    default:
      return { ok: true, value: v };
  }
}

/** The value used when nothing usable is set, and the problem to report then. */
function whenUnset(name: string, f: FieldSpec, ctx: ReadContext, why: string): { value: unknown; problem: EnvProblem | null } {
  const needed = f.required === true || (f.required === "production" && ctx.strict);
  if (f.required !== false && f.secret && f.ephemeralOk === true && !ctx.strict) {
    return { value: ephemeralSecret(name, ctx.logger), problem: { key: name, severity: "warning", message: `${name} ${why}; a random per-process value is used (ephemeral)` } };
  }
  if (needed) return { value: undefined, problem: { key: name, severity: "error", message: `${name} ${why} and is required${ctx.strict ? ` in ${ctx.appEnv}` : ""}` } };
  const fallback = !ctx.strict && !f.secret && typeof f.devDefault === "string" ? parse(f.devDefault, f, ctx) : null;
  const problem: EnvProblem | null = why === "is unset" ? null : { key: name, severity: "warning", message: `${name} ${why}; treated as unset` };
  return { value: fallback?.ok === true ? fallback.value : undefined, problem };
}

/** Learn a secret before any parser sees it (a value that fails parsing is still a secret); a postgres URL's password too. */
function learn(name: string, f: FieldSpec, v: string): boolean {
  const pw = f.kind === "postgresUrl" ? credentials(v)?.password : undefined; // one that fails to parse is reported by the parser
  if (pw) rememberSecret(pw, { label: name });
  return rememberSecret(v, { label: name });
}

function readField(name: string, f: FieldSpec, raw: unknown, ctx: ReadContext): { value: unknown; problem: EnvProblem | null } {
  const v = present(raw);
  if (v === undefined) return whenUnset(name, f, ctx, "is unset");
  const bad = unusable(v);
  if (bad !== null && (bad.startsWith("is longer") || !NO_PLACEHOLDER_CHECK.has(f.kind ?? "string"))) return whenUnset(name, f, ctx, bad);
  const learned = f.secret ? learn(name, f, v) : true;
  const parsed = parse(v, f, ctx);
  if (!parsed.ok) {
    const fallback = whenUnset(name, f, ctx, parsed.why);
    return { value: fallback.value, problem: { key: name, severity: "error", message: `${name} ${parsed.why}` } };
  }
  let problem: EnvProblem | null = null;
  if (f.secret) {
    // A key's bytes were measured (a listed key matches in any spelling); a postgres URL's password is judged on its own.
    const weak = weakSecret(v, f.kind === "base64Key" ? 0 : f.minLength ?? 32, ctx.denylist) ?? kindWeakness(v, f, ctx.denylist);
    if (weak !== null && ctx.strict) return { value: undefined, problem: { key: name, severity: "error", message: `${name} ${weak}; refused in ${ctx.appEnv}` } };
    if (!learned && ctx.strict) return { value: undefined, problem: { key: name, severity: "error", message: `${name} ${unlearnable()}; refused in ${ctx.appEnv}` } };
    if (!learned) return whenUnset(name, f, ctx, unlearnable());
    if (weak !== null) problem = { key: name, severity: "warning", message: `${name} ${weak}; allowed outside production only` };
  }
  return { value: parsed.value, problem };
}

export interface SpecReading {
  readonly values: Record<string, unknown>;
  readonly problems: EnvProblem[];
}

export function readSpec(spec: EnvSpec, source: EnvSource, ctx: ReadContext): SpecReading {
  const values: Record<string, unknown> = {};
  const problems: EnvProblem[] = [];
  for (const [name, f] of Object.entries(spec)) {
    const raw = Object.hasOwn(source, name) ? source[name] : undefined;
    const { value, problem } = readField(name, f, raw, ctx);
    values[name] = value;
    if (problem !== null) problems.push(problem);
  }
  return { values, problems };
}
