// Reading one spec against one source: at most one problem per variable, a value or undefined for each, never a throw.
// Pure apart from two process-wide effects that are the point: secrets go into the logger's redaction registry, and an
// ephemeral secret is made (and warned about) once per process.
import { rememberSecret, type Logger } from "../../core-observability/src/index";
import type { AppEnv, EnvSource, EnvSpec, FieldSpec, ParserLike } from "./fields";
import { present, unusable, weakSecret, type EnvProblem } from "./checks";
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

function parseUrl(v: string, f: FieldSpec, ctx: ReadContext): Parsed {
  let u: URL;
  try {
    u = new URL(v);
  } catch {
    return { ok: false, why: "is not a URL" };
  }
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
  if (f.kind === "postgresUrl") try { rememberSecret(decodeURIComponent(new URL(v).password), { label: name }); } catch { /* the parser reports it */ }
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
    const key = f.kind === "base64Key"; // a key's bytes were measured, and a listed key matches in any spelling
    const weak = weakSecret(v, key ? 0 : f.minLength ?? 32, ctx.denylist) ?? (key && listedKey(v, ctx.denylist) ? "holds a committed development value" : null);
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
